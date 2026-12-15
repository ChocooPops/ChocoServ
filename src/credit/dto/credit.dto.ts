import { IsInt, IsOptional, IsString, MaxLength } from 'class-validator';
import { Credit } from './credit.interface';
import { IsImageSource } from 'src/common-validation/validators';

export class CreditDto implements Credit {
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
    @IsImageSource()
    srcPoster: string | null;
}
