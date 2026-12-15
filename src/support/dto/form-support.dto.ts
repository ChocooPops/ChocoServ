import { IsInt, IsOptional, IsString, MaxLength } from 'class-validator';
import { FormSupport } from './form-support.interface';

export class FormSupportDto implements FormSupport {
    @IsOptional()
    @IsInt()
    id: number;

    @IsOptional()
    @IsString()
    @MaxLength(200)
    subject: string;

    @IsOptional()
    @IsString()
    @MaxLength(200)
    areaConcerned: string;

    @IsOptional()
    @IsString()
    @MaxLength(5000)
    description: string;
}
