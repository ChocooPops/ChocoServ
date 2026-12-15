import { Controller, ParseIntPipe, Param, Query, Get, Body, Post, DefaultValuePipe, ParseEnumPipe } from '@nestjs/common';
import { UserCategoryPreferences } from '../dto/user-category-preferences.interface';
import { StatUserService } from '../service/stat-user.service';
import { CurrentUser } from 'src/guard/current-user.guard';
import { resolveTargetUserId } from 'src/guard/target-user.util';
import { Role } from 'src/user/dto/role.enum';
import { WatchTimeStats } from '../dto/watch-time-stats.interface';
import { WatchingStatsResponse } from '../dto/watching-stats-response.interface';
import { PeriodType } from '../dto/period.type';
import { ContentType } from '../dto/content.type';
import { TopMediaResponse } from '../dto/top-media-response.interface';
import { MediaTypeFilter } from '../dto/media-type-filter.interface';
import { ProgressingStreamMedia } from '../dto/progressing-stream-media.interface';
import { DateQueryPipe } from 'src/common-validation/pipes';

// Allowed values of the string-literal query parameters (used by ParseEnumPipe)
const PERIOD_TYPES: Record<PeriodType, PeriodType> = { day: 'day', week: 'week', month: 'month', year: 'year' };
const CONTENT_TYPES: Record<ContentType, ContentType> = { all: 'all', movies: 'movies', series: 'series' };
const MEDIA_TYPE_FILTERS: Record<MediaTypeFilter, MediaTypeFilter> = { all: 'all', MOVIE: 'MOVIE', SERIES: 'SERIES' };
const MAX_LIMIT: number = 100;

const clampLimit = (limit: number): number => Math.min(Math.max(limit, 1), MAX_LIMIT);

@Controller('stat-user')
export class StatUserController {

  constructor(private readonly statUserService: StatUserService) {}

  @Post('save-watching-progress-movie/:movieId')
  async saveStatUserForMovie(
    @CurrentUser('sub') userId: number,
    @Param('movieId', ParseIntPipe) movieId: number,
    @Body('watchProgress') watchProgress: number,
  ): Promise<ProgressingStreamMedia> {
    return this.statUserService.saveStatUserForMovie(userId, movieId, watchProgress);
  }

  @Post('save-watching-progress-episode/:episodeId')
  async saveStatUserForEpisode(
    @CurrentUser('sub') userId: number,
    @Param('episodeId', ParseIntPipe) episodeId: number,
    @Body('watchProgress') watchProgress: number,
  ): Promise<ProgressingStreamMedia> {
    return this.statUserService.saveStatUserForEpisode(userId, episodeId, watchProgress);
  }

  @Get(':userId/categories/preferences')
  async getPreferredCategories(
    @CurrentUser() currentUser: { sub: number, role: Role },
    @Param('userId', ParseIntPipe) userId: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ): Promise<UserCategoryPreferences> {
    return this.statUserService.getUserPreferredCategories(
      resolveTargetUserId(currentUser, userId),
      clampLimit(limit),
    );
  }

  @Get(':userId/categories/preferences-weighted')
  async getPreferredCategoriesWeighted(
    @CurrentUser() currentUser: { sub: number, role: Role },
    @Param('userId', ParseIntPipe) userId: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ): Promise<UserCategoryPreferences> {
    return this.statUserService.getUserPreferredCategoriesWeighted(
      resolveTargetUserId(currentUser, userId),
      clampLimit(limit),
    );
  }

  @Get(':userId/categories/preferences-by-time')
  async getPreferredCategoriesByTime(
    @CurrentUser() currentUser: { sub: number, role: Role },
    @Param('userId', ParseIntPipe) userId: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    return this.statUserService.getUserPreferredCategoriesByTime(
      resolveTargetUserId(currentUser, userId),
      clampLimit(limit),
    );
  }

  @Get('users/:userId/watch-time')
  async getUserWatchTime(
    @CurrentUser() currentUser: { sub: number, role: Role },
    @Param('userId', ParseIntPipe) userId: number,
  ): Promise<WatchTimeStats> {
    return this.statUserService.getUserWatchTime(resolveTargetUserId(currentUser, userId));
  }

  @Get('users/:userId/watching-history')
  async getUserWatchingHistory(
    @CurrentUser() currentUser: { sub: number, role: Role },
    @Param('userId', ParseIntPipe) userId: number,
    @Query('startDate', DateQueryPipe) startDate: string,
    @Query('periodType', new ParseEnumPipe(PERIOD_TYPES, { optional: true })) periodType: PeriodType = 'month',
    @Query('contentType', new ParseEnumPipe(CONTENT_TYPES, { optional: true })) contentType: ContentType = 'all',
  ): Promise<WatchingStatsResponse> {
    return this.statUserService.getUserWatchingHistory(
      resolveTargetUserId(currentUser, userId),
      startDate,
      periodType,
      contentType,
    );
  }

  @Get('users/:userId/top-media')
  async getUserTopMedia(
    @CurrentUser() currentUser: { sub: number, role: Role },
    @Param('userId', ParseIntPipe) userId: number,
    @Query('mediaType', new ParseEnumPipe(MEDIA_TYPE_FILTERS, { optional: true })) mediaType: MediaTypeFilter = 'all',
  ): Promise<TopMediaResponse> {
    return this.statUserService.getUserTopMedia(resolveTargetUserId(currentUser, userId), mediaType);
  }

}
