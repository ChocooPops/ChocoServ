import { Controller, Get, Post, UseGuards, Put, Delete, ParseIntPipe, Body, Param, Query } from '@nestjs/common';
import { LicenseService } from '../service/license.service';
import { AdminUserGuard } from 'src/guard/admin-user.guard';
import { License } from '../dto/license.interface';
import { ReturnMessage } from 'src/common-interface/return-message.interface';
import { Graph } from 'src/common-interface/graph.intrface';
import { CurrentUser } from 'src/guard/current-user.guard';
import { EditLicenseDto } from '../dto/edit-license.dto';
import { KeywordPipe, ParseIdArrayPipe } from 'src/common-validation/pipes';

@Controller('license')
export class LicenseController {

    constructor(private licenseService: LicenseService) { }

    @Get('graph')
    async getGraphLicense(): Promise<Graph> {
        return await this.licenseService.getGraphLicense();
    }

    @Get('home-page')
    async getAllLicenseHome(): Promise<License[]> {
        return await this.licenseService.getLicenseHome();
    }

    @Get('research-page')
    async getAllLicenseResearch(): Promise<License[]> {
        return await this.licenseService.getLicenseResearch();
    }

    @Get('research/:keyWord')
    async getAllLicenseWanted(@Param('keyWord', KeywordPipe) keyWord: string): Promise<License[]> {
        return await this.licenseService.getLicenseByResearched(keyWord);
    }

    @Get(':id')
    async getLicenseById(
        @CurrentUser('sub') userId: number, 
        @Param('id', ParseIntPipe) id: number, 
        @Query('setOrder') setOrder: any
    ): Promise<License> {
        return await this.licenseService.getEntirelyLicenseById(userId, id, setOrder);
    }

    @UseGuards(AdminUserGuard)
    @Post('add')
    async addData(@Body() newLicense: EditLicenseDto): Promise<ReturnMessage> {
        return await this.licenseService.insertNewLicense(newLicense);
    }

    @UseGuards(AdminUserGuard)
    @Put('modify')
    async updateData(@Body() updateLicense: EditLicenseDto): Promise<ReturnMessage> {
        return await this.licenseService.updateLicense(updateLicense);
    }

    @UseGuards(AdminUserGuard)
    @Put('change-order-home-license')
    async changeOrderHomeLicense(@Body(new ParseIdArrayPipe()) licenses: number[]): Promise<ReturnMessage> {
        return await this.licenseService.updateOrderLicenseByPosition(licenses, 1);
    }

    @UseGuards(AdminUserGuard)
    @Put('change-order-research-license')
    async changeOrderResearchLicense(@Body(new ParseIdArrayPipe()) licenses: number[]): Promise<ReturnMessage> {
        return await this.licenseService.updateOrderLicenseByPosition(licenses, 0);
    }

    @UseGuards(AdminUserGuard)
    @Delete('delete/:id')
    async deleteData(@Param('id', ParseIntPipe) id: number): Promise<ReturnMessage> {
        return await this.licenseService.deleteLicenseById(id);
    }

}
