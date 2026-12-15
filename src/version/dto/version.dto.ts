import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';
import { Version } from './version.interface';
import { OS } from './os.enum';
import { IsDateLike } from 'src/common-validation/validators';

export class VersionDto implements Version {
    @IsOptional()
    @IsInt()
    id: number;

    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    num: string;

    @IsEnum(OS)
    os: OS;

    // Download link opened by the clients: only http(s), never file:// or javascript:
    @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
    @MaxLength(555)
    link: string;

    @IsOptional()
    @IsDateLike()
    createdAt: Date;

    @IsOptional()
    @IsDateLike()
    updatedAt: Date;
}
