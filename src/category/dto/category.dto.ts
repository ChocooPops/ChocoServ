import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsString, MaxLength } from 'class-validator';
import { Category } from './category.interface';

export class CategoryDto implements Category {
    @IsOptional()
    @IsInt()
    id: number;

    @IsOptional()
    @IsInt()
    tmdbId: number;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    translationKey: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    nameSelection: string;

    @IsOptional()
    @IsArray()
    @ArrayMaxSize(10_000)
    @IsInt({ each: true })
    movies: number[];

    @IsOptional()
    @IsArray()
    @ArrayMaxSize(10_000)
    @IsInt({ each: true })
    series: number[];
}
