import { Injectable, Inject } from '@nestjs/common';
import { NewsVideoRunning } from '../dto/news-video-running.interface';
import { EditNewsVideoRunning } from '../dto/edit-news-video-running.interface';
import { ReturnMessage } from 'src/common-interface/return-message.interface';
import { DATABASE_POOL } from 'src/database/database.module';
import * as mariadb from 'mariadb';
import { FormatPathService } from 'src/common-service/format-path.service';
import { IntervalShowed } from 'src/media/dto/interval-showed.interface';
import { VerifTimerShowService } from 'src/common-service/verif-timer-show.service';
import { MediaType } from 'src/media/dto/media-type.enum';
import { MovieService } from 'src/movie/service/movie.service';
import { SeriesService } from 'src/series/service/series.service';
import { execFile } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';
import * as fs from 'fs/promises';
import { MediaService } from 'src/media/service/media/media.service';
import { I18nService } from 'nestjs-i18n';
import { Movie } from 'src/movie/dto/movie.interface';
import { Series } from 'src/series/dto/series.interface';
import { UserTabService } from 'src/user/service/user-tab/user-tab.service';

const execFileAsync = promisify(execFile);

const ORIGINAL_AUDIO_LANGS = ['orig', 'und', 'zxx', 'jpn', 'chi'];

@Injectable()
export class NewsVideoRunningService {
    
    private readonly newsPath: string = path.join(process.cwd(), 'videos');

    constructor(@Inject(DATABASE_POOL) private readonly pool: mariadb.Pool,
        private readonly formatPathService: FormatPathService,
        private readonly verifTimerShowService: VerifTimerShowService,
        private readonly mediaService: MediaService,
        private readonly movieService: MovieService,
        private readonly seriesService: SeriesService,
        private readonly i18nService: I18nService,
        private readonly userTabService: UserTabService) { }


    public async getSimpleNewsRunningById(newsId: number): Promise<NewsVideoRunning | null> {
        const conn = await this.pool.getConnection();
        try {
            const query: string = `SELECT * FROM News_Video_Running WHERE id = ?`;
            const result: NewsVideoRunning[] = await conn.query(query, [newsId]);
            return result[0] ?? null;
        } catch (error) {
            throw error;
        } finally {
            await conn.release();
        }
    }

    private getQuerySelectNewsVideoRunning(WHERE: string, isRandom: boolean, otherInfo: boolean): string {
        const RANDOM: string = isRandom ? `
            ORDER BY RAND()
            LIMIT 1;
        ` : '';
        return `
        SELECT
            JSON_OBJECT(
                'id', n.id,
                'srcBackground', pnews.name,
                'startShow', n.startShow,
                'endShow', n.endShow,
                'mediaLibraryId', n.mediaLibraryId,
                'activated', n.activated,
                ${otherInfo ? `'path', n.path,` : ''}
                'media', ${this.mediaService.getQuerySelectOneMedia()}
            ) AS news

        FROM News_Video_Running n
        LEFT JOIN media m ON m.id = n.mediaId
        LEFT JOIN poster pnews ON pnews.id = n.srcBackground
        ${this.mediaService.getQueryJoinMedia()}
        ${WHERE}
        ${RANDOM};`
    }

    private getFormatedNewsVideoRunning(news: any): NewsVideoRunning {
        const formatedNews: NewsVideoRunning = news.news ? news.news : news;
        formatedNews.srcBackground = this.formatPathService.getOneFormatedPosterUrl(formatedNews.media.id, formatedNews.media.mediaType, formatedNews.srcBackground);
        if (formatedNews.media.mediaType === MediaType.MOVIE) {
            formatedNews.media = this.movieService.getFormatedMovie(formatedNews.media);
        } else if (formatedNews.media.mediaType === MediaType.SERIES) {
            formatedNews.media = this.seriesService.getFormatedSeries(formatedNews.media);
        }
        formatedNews.activated = formatedNews.activated ? true : false;
        return formatedNews;
    }

    public async getRandomNewsMovieRunning(userId: number): Promise<NewsVideoRunning> {
        const conn = await this.pool.getConnection();
        try {
            const query: string = this.getQuerySelectNewsVideoRunning(`WHERE m.mediaType = ? AND activated = 1`, true, false);
            const news: NewsVideoRunning[] = await conn.query(query, [...this.userTabService.getUserTab(userId), MediaType.MOVIE]);
            if (news.length > 0) {
                news[0] = this.getFormatedNewsVideoRunning(news[0]);
                return news[0];
            } else {
                const movie: Movie = await this.movieService.getRandomMovie();
                return {
                    id: movie.id,
                    mediaLibraryId: movie.mediaLibraryId,
                    srcBackground: movie.srcBackgroundImage,
                    startShow: '00:00:00',
                    endShow: '00:00:00',
                    activated: false,
                    path: '',
                    media: movie
                }
            }
        } catch (error) {
            return null;
        } finally {
            await conn.release();
        }
    }

    public async getRandomSeriesRunning(userId: number): Promise<NewsVideoRunning> {
        const conn = await this.pool.getConnection();
        try {
            const query: string = this.getQuerySelectNewsVideoRunning(`WHERE m.mediaType = ? AND activated = 1`, true, false);
            const news: NewsVideoRunning[] = await conn.query(query, [...this.userTabService.getUserTab(userId), MediaType.SERIES]);
            if (news.length > 0) {
                news[0] = this.getFormatedNewsVideoRunning(news[0]);
                return news[0];
            } else {
                const series: Series = await this.seriesService.getRandomSeries();
                return {
                    id: series.id,
                    mediaLibraryId: series.mediaLibraryId,
                    srcBackground: series.srcBackgroundImage,
                    startShow: '00:00:00',
                    endShow: '00:00:00',
                    activated: false,
                    path: '',
                    media: series
                }
            }
        } catch (error) {
            return null;
        } finally {
            await conn.release();
        }
    }

    public async getAllNewsMovieRunning(getPath: boolean = false): Promise<NewsVideoRunning[]> {
        const conn = await this.pool.getConnection();
        try {
            const query: string = this.getQuerySelectNewsVideoRunning(`WHERE m.mediaType = ?`, false, getPath);
            const news: NewsVideoRunning[] = await conn.query(query, [...this.userTabService.getUserTab(-1), MediaType.MOVIE]);
            news.forEach((item: NewsVideoRunning, index) => {
                news[index] = this.getFormatedNewsVideoRunning(item);
            });
            return news ?? [];
        } catch (error) {
            return [];
        } finally {
            await conn.release();
        }
    }

    public async getAllNewsSeriesRunning(getPath: boolean = false): Promise<NewsVideoRunning[]> {
        const conn = await this.pool.getConnection();
        try {
            const query: string = this.getQuerySelectNewsVideoRunning(`WHERE m.mediaType = ?`, false, getPath);
            const news: NewsVideoRunning[] = await conn.query(query, [...this.userTabService.getUserTab(-1), MediaType.SERIES]);
            news.forEach((item: NewsVideoRunning, index) => {
                news[index] = this.getFormatedNewsVideoRunning(item);
            });
            return news ?? [];
        } catch (error) {
            return [];
        } finally {
            await conn.release();
        }
    }

    public async deleteNewsVideoRunning(newsId: number): Promise<ReturnMessage> {
        const conn = await this.pool.getConnection();
        try {
            const news = await this.getSimpleNewsRunningById(newsId);
            if (!news) {
                return {
                    id: -1,
                    state: false,
                    message: this.i18nService.t('common.NEWS.NOT_FOUND')
                };
            }

            // Suppression du fichier avant la ligne SQL
            if (news.path) {
                await this.deleteProcessedVideo(news.path);
            }

            await conn.query(`DELETE FROM News_Video_Running WHERE id = ?`, [newsId]);

            return {
                id: newsId,
                state: true,
                message: this.i18nService.t('common.NEWS.DELETED_ONE')
            };
        } catch (error: any) {
            return {
                id: -1,
                state: false,
                message: `${this.i18nService.t('common.ERROR')}: ${error.sqlMessage || error.message}`
            };
        } finally {
            await conn.release();
        }
    }

    private async getOriginalAudioStreamIndex(inputPath: string): Promise<number> {
        try {
            // execFile: no shell, the file name is never interpreted (prevents command injection)
            const { stdout } = await execFileAsync('ffprobe', [
                '-v', 'quiet',
                '-print_format', 'json',
                '-show_streams',
                '-select_streams', 'a',
                inputPath
            ], { maxBuffer: 10 * 1024 * 1024 });
            const probeData = JSON.parse(stdout) as {
                streams: Array<{ index: number; tags?: { language?: string, title?: string } }>
            };

            if (!probeData.streams || probeData.streams.length === 0) {
                return 0;
            }

            const originalStream = probeData.streams.find(stream => {
                const lang = stream.tags?.language?.toLowerCase() ?? '';
                const title = stream.tags?.title?.toLowerCase() ?? '';

                return ORIGINAL_AUDIO_LANGS.includes(lang) || /\bvo\b/.test(title);
            });

            if (originalStream) {
                const audioPosition = probeData.streams.findIndex(s => s.index === originalStream.index);
                return audioPosition >= 0 ? audioPosition : 0;
            }

            return 0;
        } catch {
            return 0;
        }
    }

    private async processVideoWithFFmpeg(
        inputPath: string,
        startShow: string,
        endShow: string,
        mediaLibraryId: string
    ): Promise<string> {
        await fs.mkdir(this.newsPath, { recursive: true });

        const outputFilename = `news_${mediaLibraryId}.mp4`;
        const outputPath = path.join(this.newsPath, outputFilename);

        const audioStreamIndex = await this.getOriginalAudioStreamIndex(inputPath);

        const durationSeconds = this.timecodeToSeconds(endShow) - this.timecodeToSeconds(startShow);

        const args = [
            '-ss', startShow,              // AVANT -i : seek rapide + précis sur la keyframe
            '-i', inputPath,
            '-t', durationSeconds.toString(), // durée plutôt que -to (plus fiable avec -ss en input)
            '-map', '0:v:0',
            '-map', `0:a:${audioStreamIndex}`,
            '-c:v', 'copy',
            '-c:a', 'aac',
            '-b:a', '192k',
            '-avoid_negative_ts', 'make_zero', // évite le décalage de timestamps au début
            '-y',
            outputPath
        ];

        try {
            const { stderr } = await execFileAsync('ffmpeg', args);

            if (stderr && stderr.includes('Error')) {
                throw new Error(stderr);
            }
            return outputPath;
        } catch (error) {
            throw error;
        }
    }

    private timecodeToSeconds(timecode: string): number {
        const [h, m, s] = timecode.split(':').map(Number);
        return h * 3600 + m * 60 + s;
    }

    private async deleteProcessedVideo(filePath: string): Promise<void> {
        try {
            if (filePath && filePath.startsWith(this.newsPath)) {
                await fs.unlink(filePath);
            }
        } catch (error) {
            // Fichier déjà supprimé ou inexistant, on ignore silencieusement
        }
    }

    private newsNeedsUpdate(
        existingNews: NewsVideoRunning | undefined,
        newMediaLibraryId: string,
        newStartShow: string,
        newEndShow: string
    ): boolean {
        if (!existingNews) {
            return true;
        }

        return existingNews.mediaLibraryId !== newMediaLibraryId ||
            existingNews.startShow !== newStartShow ||
            existingNews.endShow !== newEndShow;
    }

    public async updateNewsVideoRunning(newsUpdate: EditNewsVideoRunning[], mediaType: MediaType): Promise<ReturnMessage> {
        const conn = await this.pool.getConnection();
        try {
            await conn.beginTransaction();

            const existingNews: NewsVideoRunning[] = mediaType === MediaType.MOVIE
                ? await this.getAllNewsMovieRunning(true)
                : mediaType === MediaType.SERIES
                    ? await this.getAllNewsSeriesRunning(true)
                    : [];

            const existingNewsMap = new Map(
                existingNews.map(news => [news.mediaLibraryId, news])
            );

            const newnewMediaLibraryIds = new Set(newsUpdate.map(n => n.mediaLibraryId));
            const newsToDelete = existingNews.filter(
                news => !newnewMediaLibraryIds.has(news.mediaLibraryId)
            );

            for (const news of newsToDelete) {
                if (news.path) {
                    await this.deleteProcessedVideo(news.path);
                }
                await conn.query(`DELETE FROM News_Video_Running WHERE mediaLibraryId = ?`, [news.mediaLibraryId]);
            }

            let processedCount = 0;
            let updatedCount = 0;
            let insertedCount = 0;
            let skippedCount = 0;

            for (const news of newsUpdate) {
                const interval: IntervalShowed = this.verifTimerShowService.getGoodIntervalWhenMovieShowed(
                    news.startShow,
                    news.endShow
                );

                const existingNewsItem = existingNewsMap.get(news.mediaLibraryId);
                let processedPath: string | null = null;

                if (this.newsNeedsUpdate(existingNewsItem, news.mediaLibraryId, interval.start, interval.end)) {
                    if (existingNewsItem?.path) {
                        await this.deleteProcessedVideo(existingNewsItem.path);
                    }

                    try {
                        const result = await conn.query(`SELECT path FROM Media_Library WHERE id = ?`, [news.mediaLibraryId]);
                        const mediaPath = result[0]?.path;

                        if (mediaPath) {
                            processedPath = await this.processVideoWithFFmpeg(
                                mediaPath,
                                interval.start,
                                interval.end,
                                news.mediaLibraryId
                            );
                            processedCount++;
                        }
                    } catch (error) {
                        throw error;
                    }
                } else {
                    processedPath = existingNewsItem.path;
                    skippedCount++;
                }

                if (existingNewsItem) {
                    await conn.query(`
                        UPDATE News_Video_Running
                        SET mediaId = ?,
                            srcBackground = ?,
                            startShow = ?,
                            endShow = ?,
                            activated = ?,
                            path = ?
                        WHERE mediaLibraryId = ?
                    `, [
                        news.mediaId,
                        this.formatPathService.getPotserIdByUrl(news.srcBackground),
                        interval.start,
                        interval.end,
                        news.activated ?? 0,
                        processedPath,
                        news.mediaLibraryId
                    ]);
                    updatedCount++;
                } else {
                    await conn.query(`
                        INSERT INTO News_Video_Running
                        (mediaId, srcBackground, mediaLibraryId, startShow, endShow, activated, path)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                    `, [
                        news.mediaId,
                        this.formatPathService.getPotserIdByUrl(news.srcBackground),
                        news.mediaLibraryId,
                        interval.start,
                        interval.end,
                        news.activated ?? 0,
                        processedPath
                    ]);
                    insertedCount++;
                }
            }

            await conn.commit();

            return {
                id: 0,
                state: true,
                message: `  ${this.i18nService.t("common.NEWS.NEWS")} (${mediaType}) \n
                            ${this.i18nService.t("common.NEWS.ADDED")} ${insertedCount} \n
                            ${this.i18nService.t("common.NEWS.UPDATED")}: ${updatedCount} \n
                            ${this.i18nService.t("common.NEWS.PROCESSED_VIDEOS")}: ${processedCount} \n
                            ${this.i18nService.t("common.NEWS.REUSED")}: ${skippedCount} \n
                            ${this.i18nService.t("common.NEWS.DELETED")}: ${newsToDelete.length}`
            };

        } catch (error: any) {
            await conn.rollback();
            return {
                id: -1,
                state: false,
                message: `${this.i18nService.t("common.ERROR")}: ${error.sqlMessage || error.message}`
            };
        } finally {
            await conn.release();
        }
    }
}