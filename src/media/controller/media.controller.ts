import { Controller, Get, Param, UseGuards, Query, ParseIntPipe, Body, Post, ParseArrayPipe, ParseEnumPipe, BadRequestException } from '@nestjs/common';
import { Media } from '../dto/media.interface';
import { MovieService } from 'src/movie/service/movie.service';
import { SeriesService } from 'src/series/service/series.service';
import { MediaType } from '../dto/media-type.enum';
import { AdminUserGuard } from 'src/guard/admin-user.guard';
import { Node } from 'src/common-interface/node.interface';
import { CurrentUser } from 'src/guard/current-user.guard';
import { FILTERS } from '../dto/catalog/filters.interface';
import { SortCatalog } from '../dto/catalog/sort-catalog.enum';
import { MediaSubstitutionSerivce } from '../service/media-substitution/media-substitution.service';
import { MediaService } from '../service/media/media.service';
import { resolveTargetUserId } from 'src/guard/target-user.util';
import { Role } from 'src/user/dto/role.enum';
import { FilterDto, MAX_CATALOG_FILTERS } from '../dto/catalog/filters.dto';
import { KeywordPipe } from 'src/common-validation/pipes';

@Controller('media')
export class MediaController {

    constructor(private readonly mediaService: MediaService,
        private readonly movieService: MovieService,
        private readonly seriesService: SeriesService,
        private readonly mediaSubstitutionSerivce: MediaSubstitutionSerivce
    ) { }

    private readonly MAX_CATALOG_COUNT: number = 200;

    @Get('nodes')
    async getNodesMedia(): Promise<any> {
        return await this.mediaService.getNodesMedia();
    }

    @Get('research/:keyword')
    async getMediaByResearch(@CurrentUser('sub') userId: number, @Param('keyword', KeywordPipe) keyword: string): Promise<Media[]> {
        const medias: Media[] = [];
        const items: any[] = await this.mediaService.getMediaByResearch(userId, keyword, [MediaType.MOVIE, MediaType.SERIES]);
        items.forEach((item: any) => {
            if (item.media.mediaType === MediaType.MOVIE) {
                medias.push(this.movieService.getFormatedMovie(item));
            } else if (item.media.mediaType === MediaType.SERIES) {
                medias.push(this.seriesService.getFormatedSeries(item));
            }
        });
        return medias;
    }

    @Post('catalog')
    async getMediaByCatalogFilters(
        @CurrentUser() currentUser: { sub: number, role: Role },
        @Query('sortFilter', new ParseEnumPipe(SortCatalog, { optional: true })) sortFilter: SortCatalog,
        @Query('orderDirection') orderDirection: string,
        @Query('count') count: string,
        @Query('offset') offset: string,
        @Query('userId') userId: string,
        @Body(new ParseArrayPipe({ items: FilterDto, optional: true, whitelist: true, stopAtFirstError: true })) filters: FILTERS[]
    ) {

        if (filters && filters.length > MAX_CATALOG_FILTERS) {
            throw new BadRequestException(`Too many filters (max ${MAX_CATALOG_FILTERS})`);
        }

        // Only an admin may browse the catalog as another user (watch history, etc.)
        const targetUserId: number = resolveTargetUserId(
            currentUser,
            userId && this.mediaSubstitutionSerivce.isNumeric(userId) ? Number(userId) : null
        );

        // Bound pagination to avoid huge queries
        const parsedCount: number = Number(count);
        const parsedOffset: number = Number(offset);
        const safeCount: number = Number.isInteger(parsedCount) && parsedCount > 0 ? Math.min(parsedCount, this.MAX_CATALOG_COUNT) : 50;
        const safeOffset: number = Number.isInteger(parsedOffset) && parsedOffset > 0 ? parsedOffset : 0;

        const medias: Media[] = [];
        const items: { medias: any[]; total: number } = await this.mediaSubstitutionSerivce.getMediaByCatalogFilters(
            targetUserId,
            sortFilter ?? SortCatalog.SHUFFLE,
            orderDirection !== 'false',
            safeCount,
            safeOffset,
            Array.isArray(filters) ? filters : []
        );
        items.medias.forEach((item: any) => {
            if (item.media.mediaType === MediaType.MOVIE) {
                medias.push(this.movieService.getFormatedMovie(item));
            } else if (item.media.mediaType === MediaType.SERIES) {
                medias.push(this.seriesService.getFormatedSeries(item));
            }
        });
        return {
            medias: medias,
            total: items.total
        };
    }

    @Get('media-info/:mediaId')
    async getMediaInfoById(@Param('mediaId', ParseIntPipe) mediaId: number): Promise<any> {
        return await this.mediaSubstitutionSerivce.getMediaInfoById(mediaId);
    }

    @UseGuards(AdminUserGuard)
    @Get('null-poster')
    async getMediaWithNullPoster(): Promise<{ movies: Node[], series: Node[] }> {
        return await this.mediaService.getMediaWithNullPoster();
    }

    @Get(':id')
    async getMediaById(
        @Param('id', ParseIntPipe,) id: number,
        @CurrentUser('sub') currentUserId: number
    ): Promise<Media> {
        const media: Media | null = await this.mediaService.getMediaById(id, currentUserId);
        if (media) {
            if (media.mediaType === MediaType.MOVIE) {
                return this.movieService.getFormatedMovie(media);
            } else if (media.mediaType === MediaType.SERIES) {
                return this.seriesService.getFormatedSeries(media);
            }
        } else {
            return null;
        }
    }

}
