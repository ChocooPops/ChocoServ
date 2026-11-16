import { Response } from "express";
import { MediaType } from "src/media/dto/media-type.enum";

export interface ActiveStream {
    clientKey: string;
    mediaType: MediaType;
    mediaId: number;
    response: Response | null;
    lastActivity: number;
}