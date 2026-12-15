import { HttpException, HttpStatus, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { randomInt } from 'crypto';
import { UserService } from 'src/user/service/user/user.service';
import { VerificationCodeModel } from './dto/verification-code';
import { JwtService } from '@nestjs/jwt';
import { MailService } from 'src/common-service/mail.service';
import { Role } from 'src/user/dto/role.enum';
import { TokenModel } from './dto/token.interface';
import { User } from 'src/user/dto/user.interface';
import { RegisterUser } from 'src/user/dto/register-user.interface';
import { ReturnMessage } from 'src/common-interface/return-message.interface';
import * as bcrypt from 'bcryptjs';
import { jwtConstants } from 'src/auth/constant';
import { ConfigService } from '@nestjs/config';
import { I18nService, I18nContext } from 'nestjs-i18n';

@Injectable()
export class AuthService {

    private temporaryCode: VerificationCodeModel[] = [];
    private timeAfterRemoving: number = 5 * 60 * 1000;

    // Brute-force protection (in-memory, keyed by email so it still works behind a reverse proxy)
    private readonly MAX_LOGIN_FAILURES: number = 10;
    private readonly LOGIN_LOCK_DURATION: number = 15 * 60 * 1000;
    private readonly MAX_CODE_ATTEMPTS: number = 5;
    private readonly RESEND_COOLDOWN: number = 60 * 1000;
    private loginFailures: Map<string, { count: number, firstFailureAt: number, lockedUntil: number }> = new Map();
    private codeAttempts: Map<string, number> = new Map();
    private lastCodeSentAt: Map<string, number> = new Map();

    constructor(private readonly jwtService: JwtService,
        private readonly userService: UserService,
        private readonly mailService: MailService,
        private readonly configService: ConfigService,
        private readonly i18nService: I18nService
    ) { }

    private normalizeEmail(email: unknown): string {
        return typeof email === 'string' ? email.trim().toLowerCase() : '';
    }

    private tooManyAttempts(): HttpException {
        return new HttpException(this.i18nService.t('common.AUTH.TOO_MANY_ATTEMPTS'), HttpStatus.TOO_MANY_REQUESTS);
    }

    private assertLoginNotLocked(key: string): void {
        const entry = this.loginFailures.get(key);
        if (entry && entry.lockedUntil > Date.now()) {
            throw this.tooManyAttempts();
        }
    }

    private registerLoginFailure(key: string): void {
        const now = Date.now();
        let entry = this.loginFailures.get(key);
        if (!entry || now - entry.firstFailureAt > this.LOGIN_LOCK_DURATION) {
            entry = { count: 0, firstFailureAt: now, lockedUntil: 0 };
        }
        entry.count++;
        if (entry.count >= this.MAX_LOGIN_FAILURES) {
            entry.lockedUntil = now + this.LOGIN_LOCK_DURATION;
            entry.count = 0;
            entry.firstFailureAt = now;
        }
        this.loginFailures.set(key, entry);
    }

    async signIn(email: string, password: string): Promise<TokenModel> {
        if (typeof email !== 'string' || typeof password !== 'string') {
            throw new UnauthorizedException(this.i18nService.t('common.AUTH.INCORRECT_PASSWORD'));
        }
        const key: string = this.normalizeEmail(email);
        this.assertLoginNotLocked(key);
        const user: User = await this.userService.getUserByEmail(email);
        if (user) {
            if (user.role !== Role.NOT_ACTIVATE) {
                if (await bcrypt.compare(password.trim(), user.password)) {
                    this.loginFailures.delete(key);
                    if (user.role !== Role.SUSPENDED) {
                        return {
                            access_token: await this.generateJwt(user)
                        };
                    } else {
                        throw new UnauthorizedException(this.i18nService.t('common.AUTH.ACCOUNT_SUSPENDED'));
                    }
                } else {
                    this.registerLoginFailure(key);
                    throw new NotFoundException(this.i18nService.t('common.AUTH.INCORRECT_PASSWORD'));
                }
            } else {
                throw new UnauthorizedException(this.i18nService.t('common.AUTH.ACCOUNT_NOT_ACTIVATED'));
            }
        } else {
            throw new NotFoundException(this.i18nService.t('common.AUTH.EMAIL_ADRESS_NOT_FOUND'));
        }
    }

    async generateJwt(user: User) {
        const payload = { sub: user.id, email: user.email, pseudo: user.pseudo, role: user.role };
        return await this.jwtService.signAsync(payload);
    }

    //CODE DE VERIFICATION SendVerificationCode
    public async sendVerificationCode(newUser: RegisterUser): Promise<ReturnMessage> {
        const lang = I18nContext.current()?.lang;

        const message = {
            id: 0,
            state: false,
            message: ''
        }
        if (newUser.pseudo && newUser.firstName && newUser.lastName && newUser.dateBorn && newUser.email) {
            const userBd: User | null = await this.userService.getUserByEmail(newUser.email);
            if (userBd) {
                if (userBd.role === Role.NOT_ACTIVATE) {
                    message.message = this.i18nService.t('common.AUTH.REGISTRATION_REQUEST_PENDING_APPROVAL');
                    message.state = false;
                } else {
                    message.message = this.i18nService.t('common.AUTH.USERNAME_ALREADY_EXISTS');
                    message.state = false;
                }
            } else {
                if (this.isValidEmail(newUser.email)) {
                    if (newUser.pseudo.trim().length >= 5) {
                        if (this.hasCodeForEmail(newUser.email)) {
                            message.message = this.i18nService.t('common.AUTH.CODE_ALREADY_SENT');
                            message.state = true;
                        } else {
                            const code: number = this.generateUnique6DigitCode(newUser);
                            this.lastCodeSentAt.set(this.normalizeEmail(newUser.email), Date.now());
                            await this.mailService.sendVerificationCode(newUser.email, code, lang);
                            message.message = this.i18nService.t('common.AUTH.CODE_SEND');
                            message.state = true;
                        }
                    } else {
                        message.message = this.i18nService.t('common.AUTH.INVALID_USERNAME');
                        message.state = false;
                    }
                } else {
                    message.message = this.i18nService.t('common.AUTH.INVALID_EMAIL_ADDRESS');
                    message.state = false;
                }
            }
        }
        return message;
    }

    public async saveNewUserNotActivate(code: number, email: string): Promise<ReturnMessage> {
        if (typeof email !== 'string') {
            return {
                id: 0,
                state: false,
                message: this.i18nService.t('common.AUTH.INVALID_VERIFICATION_CODE')
            }
        }
        const key: string = this.normalizeEmail(email);
        if ((this.codeAttempts.get(key) ?? 0) >= this.MAX_CODE_ATTEMPTS) {
            // Too many wrong codes: the pending code is invalidated, a new one must be requested
            this.deleteCodeByEmail(email);
            return {
                id: 0,
                state: false,
                message: this.i18nService.t('common.AUTH.TOO_MANY_ATTEMPTS')
            }
        }
        const userBd: User | null = await this.userService.getUserByEmail(email);
        if (!userBd) {
            const newUser: RegisterUser | null = this.getCodeByCodeAndEmail(Number(code), email)?.user;
            if (!newUser) {
                this.codeAttempts.set(key, (this.codeAttempts.get(key) ?? 0) + 1);
            }
            if (newUser) {
                try {
                    await this.userService.registerNewUser(newUser);
                    // A code can only be used once
                    this.deleteCodeByEmail(email);
                    this.codeAttempts.delete(key);
                    return {
                        id: 0,
                        state: true,
                        message: this.i18nService.t('common.AUTH.REGISTRATION_REQUEST_SENT')
                    }
                } catch (error: any) {
                    return {
                        id: 0,
                        state: false,
                        message: error.sqlMessage
                    }
                }
            } else {
                return {
                    id: 0,
                    state: false,
                    message: this.i18nService.t('common.AUTH.INVALID_VERIFICATION_CODE')
                }
            }
        } else {
            return {
                id: 0,
                state: false,
                message: this.i18nService.t('common.AUTH.USER_ALREADY_REGISTERED')
            }
        }
    }

    private generateUnique6DigitCode(user: RegisterUser): number {
        let code: number;

        do {
            // Cryptographically secure random (Math.random is predictable)
            code = randomInt(100000, 1000000);
        } while (this.temporaryCode.some(c => c.code === code));

        // A fresh code resets the wrong-attempt counter for this email
        this.codeAttempts.delete(this.normalizeEmail(user.email));

        const newEntry: VerificationCodeModel = {
            id: this.temporaryCode.length + 1,
            user,
            code,
        };

        this.temporaryCode.push(newEntry);

        setTimeout(() => {
            this.temporaryCode = this.temporaryCode.filter(c => c.code !== code);
        }, this.timeAfterRemoving);

        return code;
    }

    public async createNewCodeCodeByEmail(email: string): Promise<ReturnMessage> {
        const lang = I18nContext.current()?.lang;

        const userAlreadyExist: User | null = await this.userService.getUserByEmail(email);
        if (!userAlreadyExist) {
            try {
                const user: RegisterUser = this.getCodeByEmail(email)?.user;
                if (user) {
                    // Anti mail-bombing: at most one resend per cooldown period
                    const key: string = this.normalizeEmail(email);
                    const lastSent: number = this.lastCodeSentAt.get(key) ?? 0;
                    if (Date.now() - lastSent < this.RESEND_COOLDOWN) {
                        return {
                            id: 0,
                            state: false,
                            message: this.i18nService.t('common.AUTH.TOO_MANY_ATTEMPTS')
                        }
                    }
                    this.lastCodeSentAt.set(key, Date.now());
                    this.deleteCodeByEmail(email);
                    const code: number = this.generateUnique6DigitCode(user);
                    await this.mailService.sendVerificationCode(user.email, code, lang);
                    return {
                        id: 0,
                        state: true,
                        message: this.i18nService.t('common.AUTH.CODE_SENT')
                    }
                } else {
                    return {
                        id: 0,
                        state: false,
                        message: this.i18nService.t('common.AUTH.EMAIL_ADRESS_NOT_FOUND')
                    }
                }
            } catch (error) {
                return {
                    id: 0,
                    state: false,
                    message: this.i18nService.t('common.ERROR')
                }
            }
        } else {
            return {
                id: 0,
                state: false,
                message: this.i18nService.t('common.AUTH.USER_ALREADY_REGISTERED')
            }
        }
    }

    private getCodeByCodeAndEmail(code: number, email: string): VerificationCodeModel | undefined {
        return this.temporaryCode.find(entry => entry.code === code && entry.user.email === email);
    }

    private getCodeByEmail(email: string): VerificationCodeModel | undefined {
        return this.temporaryCode.find(entry => entry.user.email === email);
    }

    private hasCodeForEmail(email: string): boolean {
        return this.temporaryCode.some(entry => entry.user.email === email);
    }

    private deleteCodeByEmail(email: string): void {
        this.temporaryCode = this.temporaryCode.filter(
            entry => entry.user.email !== email
        );
    }

    private isValidEmail(email: string): boolean {
        const regex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)*\.[A-Za-z]{2,}$/;
        return regex.test(email);
    }

    public async verifToken(token: string): Promise<boolean> {
        if (!token) {
            throw new UnauthorizedException(this.i18nService.t('common.AUTH.MISSING_INVALID_TOKEN'));
        }
        try {
            const payload = await this.jwtService.verifyAsync(token, {
                secret: jwtConstants(this.configService).secret,
            });
            const user: User = await this.userService.getUserById(payload.sub);
            if (!user || user.role === Role.NOT_ACTIVATE || user.role === Role.SUSPENDED) {
                throw new UnauthorizedException(this.i18nService.t('common.AUTH.USER_DISABLED_OR_NOT_EXIST'));
            }
        } catch (error) {
            throw new UnauthorizedException(this.i18nService.t('common.AUTH.INVALID_EXPIRED_TOKEN'));
        }
        return true;
    }

    public async synchTokenWithRoleByUser(userId: number, role: Role): Promise<TokenModel> {
        try {
            const user: User = await this.userService.getRoleByUserId(userId);
            if (user && role !== user.role) {
                return {
                    access_token: await this.generateJwt(user)
                };
            } else {
                return { access_token: null }
            }
        } catch(error) {
            return { access_token: null }
        }
    }

}