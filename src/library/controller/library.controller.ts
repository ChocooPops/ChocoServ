import { Body, Controller, Delete, Get, Param, ParseEnumPipe, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { LibraryService } from '../service/library.service';
import { Library } from '../dto/library.interface';
import { AdminUserGuard } from 'src/guard/admin-user.guard';
import { ReturnMessage } from 'src/common-interface/return-message.interface';
import { MediaLibrary } from '../dto/media-library.interface';
import { MediaType } from 'src/media/dto/media-type.enum';
import { LibraryDto, ModifyPathDto, ModifyTmdbIdDto } from '../dto/library.dto';

@Controller('library')
export class LibraryController {

    constructor(private readonly libraryService: LibraryService) { }

    @UseGuards(AdminUserGuard)
    @Get('media-missing-files')
    async getMediaWithMissingFiles(): Promise<any> {
        return await this.libraryService.getMediaWithMissingFiles();
    }

    @UseGuards(AdminUserGuard)
    @Get('orphan-media-library')
    async getOrphanMediaLibraries(): Promise<any> {
        return await this.libraryService.getOrphanMediaLibraries();
    }

    @UseGuards(AdminUserGuard)
    @Get('duplicate-tmdb')
    async getDuplicateTmdbIdGraph(): Promise<any> {
        return await this.libraryService.getDuplicateTmdbIdGraph();
    }

    @UseGuards(AdminUserGuard)
    @Get('libraries')
    async getAllLibrary(): Promise<Library[]> {
        return this.libraryService.getAllLibrary();
    }

    @UseGuards(AdminUserGuard)
    @Get('media-libraries/:libraryId')
    async getAllMediaLibraryByLibraryId(@Param('libraryId', ParseUUIDPipe) libraryId: string): Promise<MediaLibrary[]> {
        return await this.libraryService.getAllMediaLibraryByLibraryId(libraryId)
    }

    @UseGuards(AdminUserGuard)
    @Post()
    async addNewLibrary(@Body() library: LibraryDto): Promise<ReturnMessage> {
        return await this.libraryService.insertNewLibrary(library);
    } 

    @UseGuards(AdminUserGuard)
    @Put('refresh/:id/:mediaType')
    async refreshLibrary(@Param('id', ParseUUIDPipe) id: string, @Param('mediaType', new ParseEnumPipe(MediaType)) mediaType: MediaType): Promise<any> {
        return await this.libraryService.refreshLibrary(id, mediaType);
    }

    @UseGuards(AdminUserGuard)
    @Put('modify-tmbd/:mediaLibraryId')
    async modifyTmdbIdFromMediaLibrary(@Param('mediaLibraryId', ParseUUIDPipe) mediaLibraryId: string, @Body() body: ModifyTmdbIdDto): Promise<ReturnMessage> {
        return await this.libraryService.modifyTmdbIdFromMediaLibrary(mediaLibraryId, body.tmdbId);
    }

    @UseGuards(AdminUserGuard)
    @Put('modify-path/:mediaLibraryId')
    async modifyPathFromMediaLibrary(@Param('mediaLibraryId', ParseUUIDPipe) mediaLibraryId: string, @Body() body: ModifyPathDto): Promise<ReturnMessage> {
        return await this.libraryService.modifyPathFromMediaLibrary(mediaLibraryId, body.path);
    }

    @UseGuards(AdminUserGuard)
    @Put('reload-media-library-metadata/:mediaLibraryId')
    async modifyMediaLibraryMetadata(@Param('mediaLibraryId', ParseUUIDPipe) mediaLibraryId: string): Promise<any> {
        return await this.libraryService.reloadMediaLibraryMetadata(mediaLibraryId);
    }

    @UseGuards(AdminUserGuard)
    @Put('reload-media-library-file/:mediaLibraryId')
    async modifyMediaLibrary(@Param('mediaLibraryId', ParseUUIDPipe) mediaLibraryId: string): Promise<any> {
        return await this.libraryService.reloadMediaLibraryFile(mediaLibraryId);
    }

    @UseGuards(AdminUserGuard)
    @Delete(':id')
    async deleteLibraryById(@Param('id', ParseUUIDPipe) id: string): Promise<ReturnMessage> {
        return await this.libraryService.deleteLibraryById(id);
    }

}
