import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { CategoryEntirely } from '../dto/categoryEntirely.interface';
import { ReturnMessage } from 'src/common-interface/return-message.interface';
import { Category } from '../dto/category.interface';
import { CategorySimple } from '../dto/categorySimple.interface';
import * as mariadb from 'mariadb';
import { DATABASE_POOL } from 'src/database/database.module';
import { Media } from 'src/media/dto/media.interface';
import { MediaType } from 'src/media/dto/media-type.enum';
import { MovieService } from 'src/movie/service/movie.service';
import { SeriesService } from 'src/series/service/series.service';
import { Movie } from 'src/movie/dto/movie.interface';
import { Series } from 'src/series/dto/series.interface';
import { Link } from 'src/common-interface/link.interface';
import { Graph } from 'src/common-interface/graph.intrface';
import { Node } from 'src/common-interface/node.interface';
import { MediaService } from 'src/media/service/media/media.service';
import { TmdbService } from 'src/tmdb/service/tmdb.service';
import { CategoryTmdb } from '../dto/category-tmbd.interface';
import { I18nService } from 'nestjs-i18n';
import { UserTabService } from 'src/user/service/user-tab/user-tab.service';

@Injectable()
export class CategoryService {

    constructor(@Inject(DATABASE_POOL) private readonly pool: mariadb.Pool,
        private readonly mediaService: MediaService,
        @Inject(forwardRef(() => MovieService))
        private readonly movieService: MovieService,
        @Inject(forwardRef(() => SeriesService))
        private readonly seriesService: SeriesService,
        @Inject(forwardRef(() => TmdbService))
        private readonly tmdbService: TmdbService,
        private readonly i18nService: I18nService,
        private readonly userTabService: UserTabService
    ) { }

    public async getGraphCategory(): Promise<Graph> {
        const conn = await this.pool.getConnection();
        try {
            const nodes: Node[] = await conn.query(`Select id, 
                CONCAT(
                    UPPER(LEFT(translationKey, 1)),
                    LOWER(SUBSTRING(translationKey, 2))
                ) AS name
                FROM Category`);
            const links: Link[] = await conn.query(`Select categoryId as source, mediaId as target FROM Media_Category`);
            return {
                nodes: nodes,
                links: links
            }
        } catch (error) {
            return null;
        } finally {
            await conn.release();
        }
    }

    private getQuerySelectCategory(ORDER_MEDIA: string, WHERE: string, HAVING: string, ORDER: string, LIMIT: string): string {
        return `
            SELECT 
            JSON_OBJECT(
                'id', c.id,
                'tmdbId', c.tmdbId,
                'translationKey', c.translationKey,
                'nameSelection', c.nameSelection,
                'medias', ${this.mediaService.getQuerySelectManyMedia(ORDER_MEDIA)}
            ) AS category
        FROM category c
        LEFT JOIN media_category mec ON mec.categoryId = c.id
        LEFT JOIN media m ON m.id = mec.mediaId
        ${this.mediaService.getQueryJoinMedia()}
        ${WHERE}
        GROUP BY c.id
        ${HAVING}
        ${ORDER}
        ${LIMIT}`
    }

    private getFormatedCategoryWithDifferentiatedMedia(category: any): CategoryEntirely {
        const formatedCategory: any = category.category ? category.category : category;
        const movies: Movie[] = [];
        const series: Series[] = [];
        formatedCategory.medias.forEach((media: Media) => {
            if (media.mediaType === MediaType.MOVIE) {
                movies.push(this.movieService.getFormatedMovie(media));
            } else if (media.mediaType === MediaType.SERIES) {
                series.push(this.seriesService.getFormatedSeries(media));
            }
        });
        return {
            id: formatedCategory.id,
            tmdbId: formatedCategory.tmdbId,
            translationKey: formatedCategory.translationKey,
            nameSelection: formatedCategory.nameSelection,
            movies: movies,
            series: series
        };
    }

    private getFormatedCategoryWithMedia(category: any): CategoryEntirely {
        const formatedCategory: any = category.category ? category.category : category;
        const medias: Media[] = [];
        formatedCategory.medias.forEach((media: Media) => {
            if (media.mediaType === MediaType.MOVIE) {
                medias.push(this.movieService.getFormatedMovie(media));
            } else if (media.mediaType === MediaType.SERIES) {
                medias.push(this.seriesService.getFormatedSeries(media));
            }
        });
        return {
            id: formatedCategory.id,
            tmdbId: formatedCategory.tmdbId,
            translationKey: formatedCategory.translationKey,
            nameSelection: formatedCategory.nameSelection,
            movies: [],
            series: [],
            medias: medias
        };
    }

    public async getAllCategories(): Promise<CategorySimple[]> {
        try {
            const query = 'SELECT id, tmdbId, translationKey from Category';
            const category: CategorySimple[] = await this.pool.query(query);
            if (category.length > 0) {
                return category;
            } else {
                await this.downloadCategoryFromTmdbDatabase();
                return await this.pool.query(query);
            }
        } catch (error) {
            return [];
        }
    }

    public async getCategoryById(id: number): Promise<CategoryEntirely> {
        const conn = await this.pool.getConnection();
        try {
            const query: string = this.getQuerySelectCategory(``, `WHERE c.id = ?`, ``, ``, ``);
            const category: any[] = await conn.query(query, [...this.userTabService.getUserTab(-1), id]);
            category[0] = this.getFormatedCategoryWithDifferentiatedMedia(category[0]);
            return category[0];
        } catch (error) {
            return null;
        } finally {
            await conn.release();
        }
    }

    public async getCategoriesWithMedia(userId: number, mediaType: MediaType): Promise<CategoryEntirely[]> {
        const conn = await this.pool.getConnection();
        try {
            const ORDER_MEDIA: string = `ORDER BY RAND() LIMIT 30`;
            const WHERE: string = `WHERE m.mediaType = ?`;
            const HAVING: string = `HAVING COUNT(mec.categoryId) > 9`;
            const ORDER: string = `ORDER BY RAND()`;
            const LIMIT: string = `LIMIT 6`;
            const query: string = this.getQuerySelectCategory(ORDER_MEDIA, WHERE, HAVING, ORDER, LIMIT);
            const categories: CategoryEntirely[] = await conn.query(query, [...this.userTabService.getUserTab(userId), mediaType]);
            categories.forEach((category: CategoryEntirely, index) => {
                categories[index] = this.getFormatedCategoryWithMedia(category);
            });
            return categories;
        } catch (error) {
            return [];
        } finally {
            await conn.release();
        }
    }

    async insertNewCategory(newCategory: Category): Promise<ReturnMessage> {
        let returnedMessage !: ReturnMessage;
        if (newCategory.translationKey && newCategory.translationKey.trim() !== '' && newCategory.nameSelection && newCategory.nameSelection.trim() !== '') {
            const conn = await this.pool.getConnection();
            try {
                await conn.beginTransaction();
                const queryInsertSelection: string = `
                INSERT INTO Category (tmdbId, translationKey, nameSelection)
                VALUES (?, ?, ?);`;
                const resultInsertSelection = await conn.query(queryInsertSelection, [newCategory.tmdbId, newCategory.translationKey.trim(), newCategory.nameSelection.trim()]);
                const categoryId: number = Number(resultInsertSelection.insertId);
                const messageMediaSelection: string = await this.insertManyMediasIntoCategory([...newCategory.movies, ...newCategory.series], categoryId, conn);
                await conn.commit();
                returnedMessage = {
                    id: 1,
                    state: true,
                    message: `${this.i18nService.t("common.CATEGORY.CATEGORY_SUCCESSFULLY_ADDED")} \n ${messageMediaSelection}`,
                    other: {
                        id: categoryId,
                        translationKey: newCategory.translationKey
                    }
                }
            } catch (error: any) {
                await conn.rollback();
                returnedMessage = {
                    id: -1,
                    state: false,
                    message: `${this.i18nService.t("common.ERROR")} : ${error.sqlMessage}`
                }
            } finally {
                await conn.release();
            }
        } else {
            returnedMessage = {
                id: -1,
                state: false,
                message: this.i18nService.t("common.CATEGORY.CATEGORY_NAME_CANNOT_EMPTY")
            }
        }
        return returnedMessage;
    }

    async updateCategoryById(categoryUpdated: Category): Promise<ReturnMessage> {
        const conn = await this.pool.getConnection();
        try {
            await conn.beginTransaction();
            const category: CategoryEntirely = await this.getCategoryById(categoryUpdated.id);
            if (category && category.id) {
                const translationKey: string = categoryUpdated.translationKey && categoryUpdated.translationKey.trim() !== '' ? categoryUpdated.translationKey : category.translationKey;
                const nameSelection: string = categoryUpdated.nameSelection && categoryUpdated.nameSelection.trim() !== '' ? categoryUpdated.nameSelection : category.nameSelection;
                const queyUpdateCategory: string = `
                    UPDATE Category
                    SET tmdbId = ?, translationKey = ?, nameSelection = ? 
                    WHERE id = ?`;
                await conn.query(queyUpdateCategory, [categoryUpdated.tmdbId, translationKey.trim().toUpperCase(), nameSelection.trim(), categoryUpdated.id]);
                await conn.query('DELETE FROM Media_Category WHERE categoryId = ?', [categoryUpdated.id]);
                const messageMediaSelection: string = await this.insertManyMediasIntoCategory([...categoryUpdated.movies, ...categoryUpdated.series], categoryUpdated.id, conn);
                await conn.commit();
                return {
                    id: 1,
                    state: true,
                    message: `${this.i18nService.t("common.CATEGORY.CATEGORY_SUCCESSFULLY_UPDATED")} \n ${messageMediaSelection}`,
                    other: {
                        id: category.id,
                        translationKey: categoryUpdated.translationKey
                    }
                }
            } else {
                return {
                    id: -1,
                    state: false,
                    message: this.i18nService.t("common.CATEGORY.CATEGORY_NOT_FOUND")
                }
            }
        } catch (error: any) {
            await conn.rollback();
            return {
                id: -1,
                state: false,
                message: `${this.i18nService.t("common.ERROR")} : ${error.sqlMessage}`
            }
        } finally {
            await conn.release();
        }
    }

    async deleteCategory(categoryId: number): Promise<ReturnMessage> {
        let returnMessage !: ReturnMessage;
        const conn = await this.pool.getConnection();
        try {
            await conn.beginTransaction();
            await conn.query('DELETE FROM Media_Category WHERE categoryId = ?', [categoryId]);
            await conn.query('DELETE FROM Category WHERE id = ?', [categoryId]);
            await conn.commit();
            returnMessage = {
                id: 1,
                state: true,
                message: this.i18nService.t("common.CATEGORY.CATEGORY_SUCCESSFULLY_DELETED"),
                other: categoryId
            }
        } catch (error: any) {
            await conn.rollback();
            returnMessage = {
                id: -1,
                state: false,
                message: `${this.i18nService.t("common.ERROR")} : ${error.sqlMessage}`
            }
        } finally {
            await conn.release();
        }
        return returnMessage;
    }

    private async insertManyMediasIntoCategory(medias: number[], categoryId: number, conn: mariadb.PoolConnection): Promise<string> {
        try {
            const values: any[] = [];
            if (medias.length > 0) {
                medias.forEach((media: number) => {
                    values.push(categoryId, media);
                });
                const query: string = `
                        INSERT INTO Media_Category (categoryId, mediaId)
                        VALUES ${medias.map(() => '(?, ?)').join(', ')}`;
                await conn.query(query, values);
                return this.i18nService.t('common.CATEGORY.ADDED_TO_CATEGORY', { args: { count: medias.length } });
            } else {
                return this.i18nService.t("common.CATEGORY.NO_MEDIA_TO_ADD_INTO_CATEGORY");
            }
        } catch (error) {
            throw error;
        }
    }

    private async downloadCategoryFromTmdbDatabase(): Promise<any> {
        const conn = await this.pool.getConnection();
        try {
            await conn.beginTransaction();
            const values: any[] = [];

            const categoryMovie: CategoryTmdb[] = await this.tmdbService.getAllCategoryFromMovies();
            const categoryTv: CategoryTmdb[] = await this.tmdbService.getAllCategoryFromSeries();

            const categories: CategoryTmdb[] = Array.from(
                new Map(
                    [...categoryMovie, ...categoryTv].map(item => [item.id, item])
                ).values()
            );

            if (categories.length > 0) {
                categories.forEach((item: CategoryTmdb) => {
                    values.push(item.id, item.name.toUpperCase(), item.name);
                });

                const query: string = `
                INSERT INTO Category (tmdbId, translationKey, nameSelection)
                VALUES ${categories.map(() => '(?, ?, ?)').join(', ')};`;
                
                await conn.query(query, values);
                await conn.commit();
            }
        } catch(error) {
            await conn.rollback();
            throw error;
        } finally {
            await conn.release();
        }
    }
    
}
