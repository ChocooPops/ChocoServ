import { ArrayMaxSize, IsArray, IsBoolean, IsInt, IsOptional, IsString, MaxLength } from 'class-validator';
import { EditLicense } from './edit-license.interface';
import { IsImageSource } from 'src/common-validation/validators';

export class EditLicenseDto implements EditLicense {
    @IsOptional()
    @IsInt()
    id: number;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    name: string;

    @IsOptional()
    @IsInt()
    order: number;

    @IsOptional()
    @IsBoolean()
    position: boolean;

    @IsOptional()
    @IsImageSource()
    srcIcon: string | null;

    @IsOptional()
    @IsImageSource()
    srcLogo: string | null;

    @IsOptional()
    @IsImageSource()
    srcBackground: string | null;

    @IsOptional()
    @IsBoolean()
    isSelectionOrderRandom: boolean;

    @IsOptional()
    @IsBoolean()
    isMediaOrderRandom: boolean;

    @IsOptional()
    @IsArray()
    @ArrayMaxSize(10_000)
    @IsInt({ each: true })
    mediaList: number[];

    @IsOptional()
    @IsArray()
    @ArrayMaxSize(10_000)
    @IsInt({ each: true })
    selectionList: number[];
}
