import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { EditNewsVideoRunning } from './edit-news-video-running.interface';
import { IsImageSource } from 'src/common-validation/validators';

export class EditNewsVideoRunningDto implements EditNewsVideoRunning {
    @IsOptional()
    @IsInt()
    id: number;

    @IsOptional()
    @IsInt()
    mediaId: number;

    // Used to build the output file name (news_<id>.mp4): must be a real UUID, never a path
    @IsOptional()
    @IsUUID()
    mediaLibraryId: string;

    @IsOptional()
    @IsImageSource()
    srcBackground: string;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    startShow: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    endShow: string | null;

    @IsOptional()
    @IsBoolean()
    activated: boolean;
}
