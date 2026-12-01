import { ArrayMaxSize, IsArray, IsBoolean, IsEnum, IsInt, IsOptional, IsString, MaxLength } from 'class-validator';
import { EditSelection } from './edit-selection.interface';
import { SelectionType } from './selection-type.enum';

export class EditSelectionDto implements EditSelection {
    @IsOptional()
    @IsInt()
    id: number;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    name: string;

    @IsOptional()
    @IsBoolean()
    isOrderRandom: boolean;

    @IsOptional()
    @IsEnum(SelectionType)
    selectionType: SelectionType;

    @IsOptional()
    @IsArray()
    @ArrayMaxSize(10_000)
    @IsInt({ each: true })
    mediaList: number[];
}

export class UpdateSelectionPageDto {
    @IsArray()
    @ArrayMaxSize(1_000)
    @IsInt({ each: true })
    selectionIds: number[];

    @IsOptional()
    @IsBoolean()
    isOrderRandom: boolean;
}
