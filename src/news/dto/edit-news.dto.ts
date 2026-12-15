import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsInt, IsOptional, ValidateNested } from 'class-validator';
import { EditNews } from './edit-news.interface';
import { IsImageSource } from 'src/common-validation/validators';

export class EditNewsDto implements EditNews {
    @IsOptional()
    @IsInt()
    id: number;

    @IsOptional()
    @IsImageSource()
    srcBackground: string | null;

    @IsOptional()
    @IsInt()
    orientation: number;

    @IsInt()
    mediaId: number;
}

export class UpdateNewsDto {
    @IsArray()
    @ArrayMaxSize(200)
    @ValidateNested({ each: true })
    @Type(() => EditNewsDto)
    updatedNews: EditNewsDto[];

    @IsOptional()
    @IsBoolean()
    isOrderRandom: boolean;
}
