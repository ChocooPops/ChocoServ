import { Controller, Post, Body } from '@nestjs/common';
import { TokenModel } from './dto/token.interface';
import { Public } from '../guard/public.decorator';
import { AuthService } from './auth.service';
import { ReturnMessage } from 'src/common-interface/return-message.interface';
import { EmailDto, LoginDto, RegisterUserDto, VerifyCodeDto } from './dto/auth.dto';

@Controller('auth')
export class AuthController {

    constructor(private readonly authService: AuthService) { }

    @Post('login')
    @Public()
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

}