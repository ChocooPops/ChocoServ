import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/**
 * Validates a body that must be an array of integer ids (e.g. ordering lists).
 * Usage: @Body(new ParseIdArrayPipe()) ids: number[]
 */
@Injectable()
export class ParseIdArrayPipe implements PipeTransform<unknown, number[]> {

    constructor(private readonly maxItems: number = 10_000) { }

    transform(value: unknown): number[] {
        if (!Array.isArray(value)) {
            throw new BadRequestException('Body must be an array of ids');
        }
        if (value.length > this.maxItems) {
            throw new BadRequestException(`Too many ids (max ${this.maxItems})`);
        }
        if (!value.every((id) => Number.isInteger(id) && id > 0)) {
            throw new BadRequestException('Each id must be a positive integer');
        }
        return value as number[];
    }
}

/**
 * Optional date coming from the query string: absent/empty is accepted, otherwise it must be parseable.
 * Usage: @Query('startDate', DateQueryPipe) startDate: string
 */
@Injectable()
export class DateQueryPipe implements PipeTransform<unknown, string | undefined> {

    transform(value: unknown): string | undefined {
        if (value === undefined || value === null || value === '') {
            // Unchanged: the services keep their current handling of a missing date
            return value as string | undefined;
        }
        if (typeof value !== 'string' || value.length > 64 || isNaN(Date.parse(value))) {
            throw new BadRequestException('Invalid date');
        }
        return value;
    }
}

/**
 * Validates a free-text search keyword coming from the URL.
 * Usage: @Param('keyword', KeywordPipe) keyword: string
 */
@Injectable()
export class KeywordPipe implements PipeTransform<unknown, string> {

    private readonly MAX_LENGTH: number = 100;

    transform(value: unknown): string {
        if (typeof value !== 'string' || value.trim() === '') {
            throw new BadRequestException('Keyword is required');
        }
        if (value.length > this.MAX_LENGTH) {
            throw new BadRequestException(`Keyword is too long (max ${this.MAX_LENGTH} characters)`);
        }
        return value;
    }
}
