import { Injectable, NotFoundException } from '@nestjs/common';
import * as path from 'path';
import * as fs from 'fs';
import { Response, Request } from 'express';
import { Episode } from 'src/series/dto/episode.interface';
import { NewsVideoRunning } from 'src/news-video-running/dto/news-video-running.interface';
import { MovieService } from 'src/movie/service/movie.service';
import { SeriesService } from 'src/series/service/series.service';
import { NewsVideoRunningService } from 'src/news-video-running/service/news-video-running.service';
import { StatUserService } from 'src/stat-user/service/stat-user.service';
import { MediaType } from 'src/media/dto/media-type.enum';
import { Movie } from 'src/movie/dto/movie.interface';
import { ActiveStream } from '../dto/active-stream.interface';

@Injectable()
export class StreamService {

    private readonly MAX_CHUNK_SIZE = 10 * 1024 * 1024;

    // Open-ended requests ("bytes=N-", sent by ExoPlayer) are served up to the end
    // of the file, so the connection stays open for the whole playback (the player
    // simply stops reading when its buffer is full): closing it means the player
    // stopped, and the lock is released immediately.
    // This short grace period only covers the gap between two requests (seek,
    // players sending bounded ranges, which are still capped at MAX_CHUNK_SIZE).
    private readonly STREAM_IDLE_TIMEOUT_MS = 10 * 1000;

    // userId -> current playback (only one movie/episode at a time per user)
    private readonly activeStreams = new Map<number, ActiveStream>();

    constructor(private readonly movieService: MovieService,
        private readonly seriesService: SeriesService,
        private readonly newsVideoRunningService: NewsVideoRunningService,
        private readonly statUserService: StatUserService) { }

    private getFilePath(filename: string): string {
        return path.join(filename);
    }
    private fileExists(filename: string): boolean {
        return fs.existsSync(this.getFilePath(filename));
    }

    public async streamMovie(userId: number, movieId: number, req: Request, res: Response): Promise<any> {
        const movie: Movie = await this.movieService.getSimpleMediaById(movieId) as Movie;
        if (movie) {
            this.streamVideo(userId, movie.id, movie.path, Number(movie.duration), req, res, MediaType.MOVIE);
        } else {
            throw new NotFoundException();
        }
    }

    public async streamEpisode(userId: number, seasonId: number, episodeId: number, req: Request, res: Response): Promise<any> {
        const episode: Episode = await this.seriesService.getSimpleEpisodeById(episodeId);
        if (episode) {
            this.streamVideo(userId, episode.id, episode.path, Number(episode.duration), req, res, MediaType.EPISODE);
        } else {
            throw new NotFoundException();
        }        
    }

    public async streamNewVideoRunning(newsId: number, req: Request, res: Response): Promise<any> {
        const news: NewsVideoRunning = await this.newsVideoRunningService.getSimpleNewsRunningById(newsId);
        if (news) {
            this.streamVideo(-1, -1, news.path, 0, req, res, MediaType.OTHER);
        } else {
            throw new NotFoundException();
        }
    }

    private getClientKey(req: Request): string {
        return typeof req.query.token === 'string' ? req.query.token : '';
    }

    private isSessionAlive(session: ActiveStream): boolean {
        return session.response !== null
            || Date.now() - session.lastActivity < this.STREAM_IDLE_TIMEOUT_MS;
    }

    /**
     * Reserves the user's single video stream for this response.
     *  - ANOTHER device is still playing a video (active session) → null (rejected).
     *  - The SAME player (next chunk, seek, video switch) → takes over
     *    immediately and its previous stream, if still open, is cut:
     *    never two open streams, and no waiting during a seek.
     * Synchronous: no race condition possible between two requests.
     */
    private acquireStreamSlot(userId: number, clientKey: string, mediaId: number, mediaType: MediaType, res: Response): ActiveStream | null {
        const current = this.activeStreams.get(userId);

        if (current && this.isSessionAlive(current) && current.clientKey !== clientKey) {
            return null;
        }

        const session: ActiveStream = { clientKey, mediaType, mediaId, response: res, lastActivity: Date.now() };
        this.activeStreams.set(userId, session);

        // Cut the same player's previous stream (abandoned on seek / video switch)
        current?.response?.destroy();

        return session;
    }

    /**
     * Closes the session's stream.
     * @param playbackOver true if the player will not request anything more for
     *        this media (connection cut by the client, or end of file sent):
     *        the lock is then released immediately instead of waiting for
     *        STREAM_IDLE_TIMEOUT_MS.
     */
    private releaseStreamSlot(userId: number, session: ActiveStream, playbackOver: boolean): void {
        session.response = null;
        session.lastActivity = Date.now();

        if (playbackOver && this.activeStreams.get(userId) === session) {
            this.activeStreams.delete(userId);
        }
    }

    private async streamVideo(userId: number, mediaId: number, path: string, videoDuration: number, req: Request, res: Response, mediaType: MediaType): Promise<any> {
        let stream: fs.ReadStream | null = null;
        // true if this response contains the end of the file
        let isLastChunk = false;

        try {
            if (!path || !this.fileExists(path)) {
                return res.status(404).send('File not found');
            }

            // Only one open video stream (movie/episode) at a time per user
            const isLimited = mediaType === MediaType.MOVIE || mediaType === MediaType.EPISODE;
            if (isLimited) {
                // The client may have disconnected during the database lookup (before
                // reaching this point): 'close' has already fired, so reserve nothing.
                if (res.destroyed || !res.socket || res.socket.destroyed) {
                    return;
                }

                const session = this.acquireStreamSlot(userId, this.getClientKey(req), mediaId, mediaType, res);
                if (!session) {
                    return res.status(409).json({
                        statusCode: 409,
                        message: 'A video is already playing for this user',
                    });
                }

                res.on('close', () => {
                    // Response interrupted before the end = the client cut the connection
                    // (player closed, or a seek that will immediately send a new request).
                    const abortedByClient = !res.writableFinished;
                    this.releaseStreamSlot(userId, session, abortedByClient || isLastChunk);
                });
            }

            const stat = fs.statSync(path);
            const fileSize = stat.size;
            // react-native-video/ExoPlayer omits the Range header on its very
            // first request (position 0, unbounded length) — a plain GET
            // already means "from the start", so it's valid HTTP even though
            // VLC and manual curl -H "Range: ..." tests always send one.
            // Defaulting instead of rejecting keeps this endpoint working for
            // every real player, not just ones that happen to send Range.
            const range = req.headers.range || 'bytes=0-';
            videoDuration = videoDuration / 1000;

            const parts = range.replace(/bytes=/, '').split('-');
            const start = parseInt(parts[0], 10);

            if (isNaN(start) || start >= fileSize) {
                res.status(416).set({ 'Content-Range': `bytes */${fileSize}` });
                return res.send('Requested range not satisfiable');
            }

            // Fix 1: Limit the chunk size, only for bounded ranges ("bytes=N-M").
            // Open-ended ranges ("bytes=N-") are served up to the end of the file so
            // the connection lives as long as the playback (see STREAM_IDLE_TIMEOUT_MS).
            // Memory stays bounded: pipe() applies backpressure and highWaterMark
            // limits disk read-ahead.
            const end = parts[1]
                ? Math.min(parseInt(parts[1], 10), start + this.MAX_CHUNK_SIZE - 1, fileSize - 1)
                : fileSize - 1;

            if (end < start) {
                res.status(416).set({ 'Content-Range': `bytes */${fileSize}` });
                return res.send('Requested range not satisfiable');
            }

            const chunkSize = end - start + 1;
            isLastChunk = end === fileSize - 1;

            // Fix 2: Create the stream with a controlled highWaterMark
            stream = fs.createReadStream(path, {
                start,
                end,
                highWaterMark: 1024 * 1024, // Read in 1 MB pieces
            });

            res.status(206).set({
                'Content-Range': `bytes ${start}-${end}/${fileSize}`,
                'Accept-Ranges': 'bytes',
                'Content-Length': chunkSize,
                'Content-Type': 'video/x-matroska',
            });

            let bytesStreamed = 0;

            stream.on('data', (chunk: Buffer) => {
                bytesStreamed += chunk.length;
            });

            stream.on('error', (error: Error) => {
                console.error(`[StreamVideo] Stream error: ${error.message}`);
                // Fix 3: Cleanly destroy the stream on error
                stream?.destroy();
                if (!res.headersSent) {
                    res.status(500).send('Stream error');
                }
            });

            // Fix 3: Destroy the stream when the client disconnects
            req.on('close', () => {
                stream?.destroy();
            });

            res.on('close', () => {
                // Fix 3: Stop reading from disk immediately
                stream?.destroy();

                // Fix 4: Compute progress from the actual byte position
                const lastBytePosition = start + bytesStreamed;
                const watchProgress = (lastBytePosition / fileSize) * 100;

                if (watchProgress < 0 || watchProgress > 100) return;

                if (mediaType === MediaType.MOVIE) {
                    this.statUserService.saveStatUserForMovie(userId, mediaId, watchProgress);
                } else if (mediaType === MediaType.EPISODE) {
                    this.statUserService.saveStatUserForEpisode(userId, mediaId, watchProgress);
                }
            });

            stream.pipe(res);

        } catch (error) {
            stream?.destroy();
            if (!res.headersSent) {
                res.status(500).send('Internal server error');
            }
        }
    }

}
