import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsEnum, IsInt, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { EditMedia } from './edit-media.interface';
import { EditPoster } from './edit-poster.interface';
import { TranslationTitle } from './translation-title.interface';
import { ISO_3166_1 } from './iso-3166-1.enum';
import { SelectionType } from 'src/selection/dto/selection-type.enum';
import { MediaCredit } from 'src/credit/dto/media-credit.interface';
import { Job } from 'src/credit/dto/job.enum';
import { CategorySimple } from 'src/category/dto/categorySimple.interface';
import { IsDateLike, IsImageSource } from 'src/common-validation/validators';

/*
 * Admin edition DTOs.
 * Presence is lenient (@IsOptional: the editor sends null / -1 for new or empty values and the
 * services already handle these cases), but every field that is sent must have the right type
 * and a bounded size. Nested objects are validated too (@ValidateNested).
 */

export class TranslationTitleDto implements TranslationTitle {
    @IsString()
    @MaxLength(255)
    title: string;

    @IsEnum(ISO_3166_1)
    iso_639_1: ISO_3166_1;
}

export class MediaCreditDto implements MediaCredit {
    @IsOptional()
    @IsInt()
    id: number;

    @IsOptional()
    @IsInt()
    tmdbId: number;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    fullName: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    originalFullName: string;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    character: string | null;

    @IsOptional()
    @IsImageSource()
    srcPoster: string | null;

    @IsEnum(Job)
    job: Job;

    @IsOptional()
    @IsInt()
    episodeCount?: number;

    @IsOptional()
    @IsInt()
    order: number;
}

export class CategorySimpleDto implements CategorySimple {
    @IsInt()
    id: number;

    @IsOptional()
    @IsInt()
    tmdbId: number;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    translationKey: string;
}

export class PosterTypeDto {
    @IsOptional()
    @IsInt()
    id: number;

    @IsEnum(SelectionType)
    type_id: SelectionType;
}

export class EditPosterDto implements EditPoster {
    @IsOptional()
    @IsInt()
    id: number;

    @IsOptional()
    @IsImageSource()
    srcPoster: string | null;

    @IsOptional()
    @IsArray()
    @ArrayMaxSize(10)
    @ValidateNested({ each: true })
    @Type(() => PosterTypeDto)
    typePoster: PosterTypeDto[];
}

export class EditMediaDto implements EditMedia {
    @IsOptional()
    @IsInt()
    id: number;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    title: string;

    @IsOptional()
    @IsString()
    @MaxLength(36)
    mediaLibraryId: string;

    @IsOptional()
    @IsArray()
    @ArrayMaxSize(100)
    @ValidateNested({ each: true })
    @Type(() => TranslationTitleDto)
    otherTitles: TranslationTitleDto[];

    @IsOptional()
    @IsArray()
    @ArrayMaxSize(5000)
    @ValidateNested({ each: true })
    @Type(() => MediaCreditDto)
    credits: MediaCreditDto[];

    @IsOptional()
    @IsArray()
    @ArrayMaxSize(200)
    @ValidateNested({ each: true })
    @Type(() => CategorySimpleDto)
    categories: CategorySimpleDto[];

    @IsOptional()
    @IsArray()
    @ArrayMaxSize(1000)
    @IsString({ each: true })
    @MaxLength(255, { each: true })
    keyWords: string[];

    @IsOptional()
    @IsDateLike()
    date: Date;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    startShow: string;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    endShow: string;

    @IsOptional()
    @IsString()
    @MaxLength(5000)
    description: string | undefined;

    @IsOptional()
    @IsArray()
    @ArrayMaxSize(100)
    @ValidateNested({ each: true })
    @Type(() => EditPosterDto)
    posters: EditPosterDto[];

    @IsOptional()
    @IsArray()
    @ArrayMaxSize(100)
    @ValidateNested({ each: true })
    @Type(() => EditPosterDto)
    horizontalPoster: EditPosterDto[];

    @IsOptional()
    @IsBoolean()
    horizontalPosterSameAsBackground: boolean;

    @IsOptional()
    @IsImageSource()
    logo: string | null;

    @IsOptional()
    @IsImageSource()
    backgroundImage: string | null;
}
