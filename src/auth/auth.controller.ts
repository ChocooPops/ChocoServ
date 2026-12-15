import { Controller, Post, Body, Get } from '@nestjs/common';
import { TokenModel } from './dto/token.interface';
import { Public } from '../guard/public.decorator';
import { AuthService } from './auth.service';
import { ReturnMessage } from 'src/common-interface/return-message.interface';
import { EmailDto, LoginDto, RegisterUserDto, VerifyCodeDto } from './dto/auth.dto';
import { CurrentUser } from 'src/guard/current-user.guard';
import { Role } from 'src/user/dto/role.enum';

@Controller('auth')
export class AuthController {

    constructor(private readonly authService: AuthService) { }

    @Public()
    @Post('login')
    async login(@Body() body: LoginDto): Promise<TokenModel> {
        return await this.authService.signIn(body.email, body.password);
    }

    @Public()
    @Post('send-verification-code')
    async createNewUserNotActivate(@Body() newUser: RegisterUserDto): Promise<ReturnMessage> {
        return await this.authService.sendVerificationCode(newUser);
    }

    @Public()
    @Post('register')
    async SendVerificationCode(@Body() body: VerifyCodeDto): Promise<ReturnMessage> {
        return await this.authService.saveNewUserNotActivate(Number(body.verificationCode), body.email);
    }
    
    @Public()
    @Post('resend-verification-code')
    async createNewCodeCodeByEmail(@Body() body: EmailDto): Promise<ReturnMessage> {
        return await this.authService.createNewCodeCodeByEmail(body.email)
    }

    @Get('synch-role-token')
    async synchTokenWithRoleByUser(
        @CurrentUser('sub') userId: number,
        @CurrentUser('role') role: Role): Promise<TokenModel> {
        return await this.authService.synchTokenWithRoleByUser(userId, role);
    }

}