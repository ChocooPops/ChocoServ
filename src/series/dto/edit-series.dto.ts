import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { EditMediaDto } from 'src/media/dto/edit-media.dto';
import { EditSeries } from './edit-series.interface';
import { EditSeason } from './edit-season.interface';
import { EditEpisode } from './edit-episode.interface';
import { IsDateLike, IsImageSource } from 'src/common-validation/validators';

export class EditEpisodeDto implements EditEpisode {
    @IsOptional()
    @IsInt()
    id: number;

    @IsOptional()
    @IsInt()
    seasonId: number;

    @IsOptional()
    @IsString()
    @MaxLength(36)
    mediaLibraryId: string | undefined;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    name: string | undefined;

    @IsOptional()
    @IsInt()
    episodeNumber: number;

    @IsOptional()
    @IsString()
    @MaxLength(5000)
    description: string | undefined;

    @IsOptional()
    @IsDateLike()
    date: Date | undefined;

    @IsOptional()
    @IsImageSource()
    srcPoster: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    path?: string;
}

export class EditSeasonDto implements EditSeason {
    @IsOptional()
    @IsInt()
    id: number;

    @IsOptional()
    @IsInt()
    seriesId: number;

    @IsOptional()
    @IsString()
    @MaxLength(36)
    mediaLibraryId: string | undefined;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    name: string | undefined;

    @IsOptional()
    @IsInt()
    seasonNumber: number;

    @IsOptional()
    @IsImageSource()
    srcPoster: string | null;

    @IsOptional()
    @IsArray()
    @ArrayMaxSize(5000)
    @ValidateNested({ each: true })
    @Type(() => EditEpisodeDto)
    episodes: EditEpisodeDto[];
}

export class EditSeriesDto extends EditMediaDto implements EditSeries {
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(500)
    @ValidateNested({ each: true })
    @Type(() => EditSeasonDto)
    seasons: EditSeasonDto[];
}
