import { IsEnum, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { Library } from './library.interface';
import { MediaType } from 'src/media/dto/media-type.enum';
import { ISO_3166_1 } from 'src/media/dto/iso-3166-1.enum';
import { StateLibrary } from './state-library.enum';

export class LibraryDto implements Library {
    @IsOptional()
    @IsString()
    @MaxLength(36)
    id: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(1000)
    path: string;

    @IsIn([MediaType.MOVIE, MediaType.SERIES])
    mediaType: MediaType;

    @IsEnum(ISO_3166_1)
    lang: ISO_3166_1;

    @IsOptional()
    @IsEnum(StateLibrary)
    state: StateLibrary;
}

export class ModifyTmdbIdDto {
    @IsOptional()
    @IsInt()
    tmdbId: number;
}

export class ModifyPathDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(1000)
    path: string;
}
