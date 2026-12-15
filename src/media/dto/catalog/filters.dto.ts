import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsEnum, IsIn, IsInt, IsOptional, ValidateNested } from 'class-validator';
import { FILTERS } from './filters.interface';
import { FilterType } from './filter-type.enum';
import { Operation } from './operation.enum';
import { LogicalOperator } from './logical-operator';
import { Job } from 'src/credit/dto/job.enum';
import { IsStringOrNumber } from 'src/common-validation/validators';

export const MAX_CATALOG_FILTERS: number = 50;
const MAX_VALUES_PER_FILTER: number = 100;

export class FilterValueDto {
    @IsStringOrNumber(255)
    value: string | number;
}

export class FilterDto implements FILTERS {
    @IsOptional()
    @IsInt()
    id: number;

    @IsIn([...Object.values(FilterType), ...Object.values(Job)])
    typeData: FilterType | Job;

    @IsEnum(Operation)
    operation: Operation;

    @IsOptional()
    @IsEnum(LogicalOperator)
    logic?: LogicalOperator;

    @IsOptional()
    @IsEnum(LogicalOperator)
    valueLogic?: LogicalOperator;

    @IsArray()
    @ArrayMaxSize(MAX_VALUES_PER_FILTER)
    @ValidateNested({ each: true })
    @Type(() => FilterValueDto)
    value: FilterValueDto[];
}
