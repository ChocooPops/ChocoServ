import { Controller, Get, Put, UseGuards, Body, ParseArrayPipe } from '@nestjs/common';
import { NewsVideoRunning } from '../dto/news-video-running.interface';
import { EditNewsVideoRunning } from '../dto/edit-news-video-running.interface';
import { ReturnMessage } from 'src/common-interface/return-message.interface';
import { AdminUserGuard } from "src/guard/admin-user.guard";
import { NewsVideoRunningService } from '../service/news-video-running.service';
import { MediaType } from 'src/media/dto/media-type.enum';
import { CurrentUser } from 'src/guard/current-user.guard';
import { EditNewsVideoRunningDto } from '../dto/edit-news-video-running.dto';

const NEWS_VIDEO_RUNNING_ARRAY_PIPE = new ParseArrayPipe({ items: EditNewsVideoRunningDto, whitelist: true, stopAtFirstError: true });

@Controller('news-video-running')
export class NewsVideoRunningController {

    constructor(private newsVideoRunningService: NewsVideoRunningService) { }

    @Get('movies')
    async getRandomNewsMovieRunning(@CurrentUser('sub') userId: number): Promise<NewsVideoRunning> {
        return await this.newsVideoRunningService.getRandomNewsMovieRunning(userId);
    }

    @Get('series')
    async getRandomSeriesRunning(@CurrentUser('sub') userId: number): Promise<NewsVideoRunning> {
        return await this.newsVideoRunningService.getRandomSeriesRunning(userId);
    }

    @Get('all-movies')
    async getAllNewsMovieRunning(): Promise<NewsVideoRunning[]> {
        return await this.newsVideoRunningService.getAllNewsMovieRunning();
    }

    @Get('all-series')
    async getAllNewsSeriesRunning(): Promise<NewsVideoRunning[]> {
        return await this.newsVideoRunningService.getAllNewsSeriesRunning();
    }

    @UseGuards(AdminUserGuard)
    @Put('movies')
    async modifyNewsMovieRunning(@Body(NEWS_VIDEO_RUNNING_ARRAY_PIPE) newsUpdate: EditNewsVideoRunning[]): Promise<ReturnMessage> {
        return await this.newsVideoRunningService.updateNewsVideoRunning(newsUpdate, MediaType.MOVIE);
    }

    @UseGuards(AdminUserGuard)
    @Put('series')
    async modifyNewsSeriesRunning(@Body(NEWS_VIDEO_RUNNING_ARRAY_PIPE) newsUpdate: EditNewsVideoRunning[]): Promise<ReturnMessage> {
        return await this.newsVideoRunningService.updateNewsVideoRunning(newsUpdate,  MediaType.SERIES);
    }

}
