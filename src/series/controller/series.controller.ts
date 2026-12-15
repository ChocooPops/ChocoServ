import { Controller, Get, Post, Put, Delete, Body, Param, ParseIntPipe, UseGuards } from '@nestjs/common';
import { SeriesService } from '../service/series.service';
import { Series } from '../dto/series.interface';
import { ReturnMessage } from 'src/common-interface/return-message.interface';
import { AdminUserGuard } from 'src/guard/admin-user.guard';
import { Episode } from '../dto/episode.interface';
import { Node } from 'src/common-interface/node.interface';
import { CurrentUser } from 'src/guard/current-user.guard';
import { StatState } from 'src/stat-user/dto/stat-state.enum';
import { EditSeriesDto } from '../dto/edit-series.dto';
import { KeywordPipe } from 'src/common-validation/pipes';

@Controller('series')
export class SeriesController {

    constructor(private seriesService: SeriesService) { }

    @Get('nodes')
    async getNodesSeries(): Promise<Node[]> {
        return await this.seriesService.getNodesSeries();
    }

    @Get('research/:keyWord')
    async getMovieByResearch(@Param('keyWord', KeywordPipe) keyWord: string): Promise<Series[]> {
        return await this.seriesService.getSeriesByResearch(keyWord);
    }

    @Get('episodes/:idSeries/:idSeason')
    async getEpisodesBySeriesAndSeasonId(@CurrentUser('sub') userId: number, @Param('idSeries', ParseIntPipe) idSeries: number, @Param('idSeason', ParseIntPipe) idSeason: number): Promise<Episode[]> {
        return await this.seriesService.getEpisodesBySeriesAndSeasonId(userId, idSeries, idSeason, false);
    }

    @Get('random-series')
    async getRandomSeries(): Promise<Series> {
        return await this.seriesService.getRandomSeries();
    }

    @Get('episode/:episodeId')
    async getEpisodeById(@Param('episodeId') episodeId: number, @CurrentUser('sub') userId: number): Promise<Episode> {
        return await this.seriesService.getEpisodeById(episodeId, userId);
    }

    @Get('first-episode/:seriesId')
    async getFirstEpisodeBySeason(@Param('seriesId', ParseIntPipe) seriesId: number): Promise<Episode> {
        return await this.seriesService.getFirstEpisodeBySeason(seriesId);
    }

    @Get('last-episode-watched/:seriesId')
    async getLastWatchedEpisode(@CurrentUser('sub') userId: number, @Param('seriesId', ParseIntPipe) seriesId: number): Promise<Episode> {
        return await this.seriesService.getLastWatchedEpisode(userId, seriesId);
    }

    @Get('watchProgress/:episodeId')
    async getWatchProgressByEpisodeId(@CurrentUser('sub') userId: number, @Param('episodeId', ParseIntPipe) episodeId: number): Promise<{ watchProgress: number, state: StatState}> {
        return await this.seriesService.getWatchProgressByEpisodeId(userId, episodeId);
    }

    @Get(':id')
    async getSeriesById(@Param('id', ParseIntPipe) id: number): Promise<Series> {
        return await this.seriesService.getSeriesById(id);
    }

    @UseGuards(AdminUserGuard)
    @Post('add')
    async addData(@Body() newData: EditSeriesDto): Promise<ReturnMessage> {
        return await this.seriesService.insertNewSeries(newData, true);
    }

    @UseGuards(AdminUserGuard)
    @Put('modify')
    async modify(@Body() modifyData: EditSeriesDto): Promise<ReturnMessage> {
        return await this.seriesService.updateSeries(modifyData);
    }

    @UseGuards(AdminUserGuard)
    @Delete('delete/:id')
    async deleteData(@Param('id', ParseIntPipe) id: number): Promise<ReturnMessage> {
        return await this.seriesService.deleteSeriesById(id);
    }

}
