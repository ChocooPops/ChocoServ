import { Controller, Get, Post, Body } from '@nestjs/common';
import { Support } from '../dto/support.interface';
import { ReturnMessage } from 'src/common-interface/return-message.interface';
import { SupportService } from '../service/support.service';
import { FormSupportDto } from '../dto/form-support.dto';

@Controller('support')
export class SupportController {

    constructor(private supportService: SupportService) { }

    @Get()
    public getAllFormToSupport(): Support[] {
        return this.supportService.getAllFormToSupport();
    }

    @Post()
    public async sendFormByEmail(@Body() form: FormSupportDto): Promise<ReturnMessage> {
        return await this.supportService.sendFormByEmail(form);
    }
}
