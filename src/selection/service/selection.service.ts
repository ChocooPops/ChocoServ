import { Injectable, Inject } from '@nestjs/common';
import { Selection } from '../dto/selection.interface';
import { EditSelection } from '../dto/edit-selection.interface';
import { ReturnMessage } from 'src/common-interface/return-message.interface';
import { DATABASE_POOL } from 'src/database/database.module';
import * as mariadb from 'mariadb';
import { SelectionType } from '../dto/selection-type.enum';
import { MovieService } from 'src/movie/service/movie.service';
import { SeriesService } from 'src/series/service/series.service';
import { Media } from 'src/media/dto/media.interface';
import { MediaType } from 'src/media/dto/media-type.enum';
import { Graph } from 'src/common-interface/graph.intrface';
import { Node } from 'src/common-interface/node.interface';
import { Link } from 'src/common-interface/link.interface';
import { PageType } from '../dto/page-type.enum';
import { CategoryService } from 'src/category/service/category.service';
import { CategoryEntirely } from 'src/category/dto/categoryEntirely.interface';
import { StatUserService } from 'src/stat-user/service/stat-user.service';
import { MediaService } from 'src/media/service/media/media.service';
import { I18nService } from 'nestjs-i18n';
import { SearchService } from 'src/common-service/search.service';
import { UserTabService } from 'src/user/service/user-tab/user-tab.service';

@Injectable()
export class SelectionService {

    constructor(@Inject(DATABASE_POOL) private readonly pool: mariadb.Pool,
        private readonly mediaService: MediaService,
        private readonly movieService: MovieService,
        private readonly seriesService: SeriesService,
        private readonly categoryService: CategoryService,
        private readonly statUserService: StatUserService,
        private readonly i18nService: I18nService,
        private readonly searchService: SearchService,
        private readonly userTabService: UserTabService) { }

    public async getGraphSelection(): Promise<Graph> {
        const conn = await this.pool.getConnection();
        try {
            const nodes: Node[] = await conn.query(`SELECT id, name FROM Selection`);
            const links: Link[] = await conn.query(`SELECT selectionId as source, mediaId as target FROM Selection_Media`);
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

    private getQuerySimpleSelections(WHERE: string, ORDER: string): string {
        return `
        SELECT id, name, selectionType 
        FROM Selection
        ${WHERE}
        ${ORDER};`
    }

    private getQuerySelections(SELECT: string, JOIN: string, WHERE: string, ORDER: string, setOrder: any = null): string {
        return `
        SELECT 
            JSON_OBJECT(
                'id', sel.id,
                'name', sel.name,
                'isOrderRandom', sel.isOrderRandom,
                'selectionType', sel.selectionType,
                ${SELECT}
                'mediaList', ${this.mediaService.getQuerySelectManyMedia(
                    `${setOrder ? 'ORDER BY sm.orderIndex asc' : 'ORDER BY IF(sel.isOrderRandom, RAND(), sm.orderIndex) ASC'}`
                )}
            ) AS selection
        FROM selection sel
        ${JOIN}
        LEFT JOIN selection_media sm ON sm.selectionId = sel.id
        LEFT JOIN media m ON m.id = sm.mediaId
        ${this.mediaService.getQueryJoinMedia()}
        ${WHERE}
        GROUP BY sel.id
        ${ORDER}`;
    }

    public getFormatedSelection(selection: any): Selection {
        const selectionFormated: Selection = selection.selection ? selection.selection : selection;
        selectionFormated.createFrom = MediaType.SELECTION;
        if (selectionFormated.mediaList) {
            selectionFormated.mediaList.forEach((media: Media, index) => {
                if (media.mediaType === MediaType.MOVIE) {
                    selectionFormated.mediaList[index] = this.movieService.getFormatedMovie(media);
                } else if (media.mediaType === MediaType.SERIES) {
                    selectionFormated.mediaList[index] = this.seriesService.getFormatedSeries(media);
                }
            });
        } else {
            selectionFormated.mediaList = [];
        }
        return selectionFormated;
    }

    private async getLatestReleaseMediaSelection(userId: number, conn: mariadb.Connection): Promise<Selection> {
        try {
            const LIMIT: number = 30;
            const results: any[] = await this.mediaService.getLatestReleaseMedia(userId, LIMIT, conn);
            results.forEach((media: Media, index) => {
                if (media.mediaType === MediaType.MOVIE) {
                    results[index] = this.movieService.getFormatedMovie(media);
                } else if (media.mediaType === MediaType.SERIES) {
                    results[index] = this.seriesService.getFormatedSeries(media);
                }
            });
            return {
                id: userId,
                name: this.i18nService.t("common.SELECTION.SELECTION_LATEST_RELEASE"),
                selectionType: SelectionType.NORMAL_POSTER,
                mediaList: results,
                createFrom: MediaType.LAST_RELEASE
            };
        } catch(error) {
            return null;
        }
    }

    public async getSelectionsByPage(userId: number, page: PageType, setOrder: any): Promise<Selection[]> {
        const conn = await this.pool.getConnection();
        try {
            let setOrderRandom: boolean = false;
            if (!setOrder) {
                const isOrderRandom: any[] = await conn.query(`SELECT isOrderRandom FROM Selection_Page WHERE pageType = ? LIMIT 1`, [page]);
                if (isOrderRandom && isOrderRandom.length > 0) {
                    setOrderRandom = isOrderRandom[0].isOrderRandom ? true : false;
                }
            }

            let ORDER: string = '';
            if (setOrderRandom) {
                ORDER = 'ORDER BY RAND()'
            } else {
                ORDER = 'ORDER BY selp.orderIndex ASC'
            }

            const finalSelections: Selection[] = [];
            const selectionLatestRelease: Selection = await this.getLatestReleaseMediaSelection(userId, conn);
            const selectionInProgress: Selection = await this.statUserService.getMediaSelectionInProgess(userId, conn);
            const query: string = this.getQuerySelections(
                `'isOrderRandom', selp.isOrderRandom,`,
                `INNER JOIN Selection_Page selp ON selp.selectionId = sel.id`,
                `WHERE selp.pageType = ?`,
                ORDER,
                setOrderRandom
            );
            const selections: any[] | null = await conn.query(query, [...this.userTabService.getUserTab(userId), page]);
            selections.forEach((selection: Selection, index) => {
                selections[index] = this.getFormatedSelection(selection);
            });
            if (selectionLatestRelease && selectionLatestRelease.mediaList.length > 0) {
                finalSelections.push(selectionLatestRelease)
            }
            if (selectionInProgress && selectionInProgress.mediaList.length > 0) {
                finalSelections.push(selectionInProgress);
            }
            if (selections) {
                finalSelections.push(...selections);
            }
            return finalSelections;
        } catch (error) {
            console.log(error)
            return [];
        } finally {
            await conn.release();
        }
    }

    public async createMediaSelectionsByTypeFromCategoryByCount(userId: number, mediaType: MediaType): Promise<Selection[]> {
        const selections: Selection[] = [];
        const categories: CategoryEntirely[] = await this.categoryService.getCategoriesWithMedia(userId, mediaType);
        categories.forEach((category: CategoryEntirely) => {
            selections.push({
                id: category.id,
                name: this.i18nService.t(category.translationKey ? `common.OTHER.${category.translationKey.trim()}` : ''),
                selectionType: SelectionType.NORMAL_POSTER,
                mediaList: category.medias || [],
                createFrom: MediaType.CATEGORY
            })
        });
        return selections;
    }

    public async getSelectionByResearched(keyWord: string): Promise<Selection[]> {
        const conn = await this.pool.getConnection();
        try {
            const normalizedKeyword = this.searchService.normalizedKeyword(keyWord);
            const normalizedKeywordNoSpace = normalizedKeyword.replace(/\s+/g, '');

            // Variantes "préfixe" (distance 1)
            const prefixKeywords: string[] = [
                normalizedKeyword,
                ...this.searchService.addUnderscoresAfterEachLetterVariants(normalizedKeyword, 1),
                ...this.searchService.replaceWithUnderscores(normalizedKeyword, 1)
            ];

            // Variantes "contient" à distance 1 (avec espaces)
            const containsKeywords: string[] = [
                normalizedKeyword,
                ...this.searchService.addUnderscoresAfterEachLetterVariants(normalizedKeyword, 1),
                ...this.searchService.replaceWithUnderscores(normalizedKeyword, 1)
            ];

            // Variantes "contient" à distance 0, sans espaces
            const containsKeywordsNoSpace: string[] = [
                normalizedKeywordNoSpace,
                ...this.searchService.addUnderscoresAfterEachLetterVariants(normalizedKeywordNoSpace, 0),
                ...this.searchService.replaceWithUnderscores(normalizedKeywordNoSpace, 0)
            ];

            const prefixConditions = prefixKeywords.map(() => `name LIKE ?`).join(' OR ');
            const containsConditions = containsKeywords.map(() => `name LIKE ?`).join(' OR ');
            const noSpaceConditions = containsKeywordsNoSpace.map(() => `REPLACE(name, ' ', '') LIKE ?`).join(' OR ');

            const WHERE: string = `
                WHERE (
                    (${prefixConditions})
                    OR (${containsConditions})
                    OR (${noSpaceConditions})
                )
            `;
            const ORDER: string = `ORDER BY CHAR_LENGTH(name) ASC LIMIT 100`;

            const params = [
                ...prefixKeywords.map((key) => `${key}%`),
                ...containsKeywords.map((key) => `%${key}%`),
                ...containsKeywordsNoSpace.map((key) => `%${key}%`)
            ];

            const query: string = this.getQuerySimpleSelections(WHERE, ORDER);
            const candidates: Selection[] = await conn.query(query, params);

            if (candidates.length === 0) {
                return [];
            }

            // Calcul de la pertinence (avec et sans espaces)
            const scored = candidates.map((selection) => {
                const normalizedName = this.searchService.normalizedKeyword(selection.name);
                const normalizedNameNoSpace = normalizedName.replace(/\s+/g, '');

                const comparisons = [
                    { name: normalizedName, key: normalizedKeyword },
                    { name: normalizedNameNoSpace, key: normalizedKeywordNoSpace }
                ];

                let best: { matchType: 0 | 1 | 2; distance: number; nameLength: number } | null = null;

                for (const { name, key } of comparisons) {
                    let matchType: 0 | 1 | 2;
                    if (name.startsWith(key)) {
                        matchType = 0;
                    } else if (name.includes(key)) {
                        matchType = 1;
                    } else {
                        matchType = 2;
                    }

                    const distance = this.searchService.levenshtein(key, name);

                    if (
                        !best ||
                        matchType < best.matchType ||
                        (matchType === best.matchType && distance < best.distance) ||
                        (matchType === best.matchType && distance === best.distance && name.length < best.nameLength)
                    ) {
                        best = { matchType, distance, nameLength: name.length };
                    }
                }

                return { selection, ...best! };
            });

            scored.sort((a, b) => {
                if (a.matchType !== b.matchType) return a.matchType - b.matchType;
                if (a.distance !== b.distance) return a.distance - b.distance;
                return a.nameLength - b.nameLength;
            });

            const finalResults = scored.slice(0, 10).map(({ selection }) => selection);
            finalResults.forEach(s => s.mediaList = []);

            return finalResults;

        } catch (error) {
            return [];
        } finally {
            await conn.release();
        }
    }

    public async getSelectionById(id: number, setOrder: any): Promise<Selection> {
        const conn = await this.pool.getConnection();
        try {
            const query: string = this.getQuerySelections(``, ``, `WHERE sel.id = ?`, ``, setOrder);
            const result = await conn.query(query, [...this.userTabService.getUserTab(-1), id]);
            return this.getFormatedSelection(result[0]);
        } catch (error) {
            return null;
        } finally {
            await conn.release();
        }
    }

    public async insertNewSelection(newSelection: EditSelection): Promise<ReturnMessage> {
        let returnedMessage !: ReturnMessage;
        if (newSelection.name && newSelection.name.trim() !== '') {
            const conn = await this.pool.getConnection();
            try {
                await conn.beginTransaction();
                const queryInsertSelection: string = `
                    INSERT INTO Selection (name, selectionType, isOrderRandom)
                    VALUES (?, ?, ?);`;
                const resultInsertSelection = await conn.query(queryInsertSelection, [newSelection.name.trim(), newSelection.selectionType || SelectionType.NORMAL_POSTER, newSelection.isOrderRandom ? 1 : 0]);
                const selectionId: number = Number(resultInsertSelection.insertId);
                const messageMediaSelection: string = await this.insertManyMediasIntoSelection(newSelection.mediaList, selectionId, conn);
                await conn.commit();
                returnedMessage = {
                    id: 1,
                    state: true,
                    message: `${this.i18nService.t("common.SELECTION.SELECTION_ADDED")} \n ${messageMediaSelection}`,
                    other: { id: selectionId }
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
                message: this.i18nService.t("common.SELECTION.SELECTION_NAME_NOT_BLANK")
            }
        }
        return returnedMessage;
    }

    public async updateSelection(updatedSelection: EditSelection): Promise<ReturnMessage> {
        const conn = await this.pool.getConnection();
        try {
            await conn.beginTransaction();
            const selection: Selection = await this.getSelectionById(updatedSelection.id, 1);
            if (selection && selection.id) {
                const name: string = updatedSelection.name && updatedSelection.name.trim() !== '' ? updatedSelection.name : selection.name;
                const queryUpdateSelection: string = `
                    UPDATE Selection
                    SET name = ?, 
                    selectionType = ?, 
                    isOrderRandom = ?
                    WHERE id = ?`
                await conn.query(queryUpdateSelection, [
                    name.trim(), 
                    updatedSelection.selectionType, 
                    updatedSelection.isOrderRandom ? 1 : 0, 
                    updatedSelection.id
                ]);
                await conn.query('DELETE FROM Selection_Media WHERE selectionId = ?', [updatedSelection.id]);
                const messageMediaSelection: string = await this.insertManyMediasIntoSelection(updatedSelection.mediaList, updatedSelection.id, conn);
                await conn.commit();
                return {
                    id: 1,
                    state: true,
                    message: `${this.i18nService.t("common.SELECTION.SELECTION_MODIFIED")} \n ${messageMediaSelection}`,
                    other: { id: updatedSelection.id }
                }
            } else {
                return {
                    id: -1,
                    state: false,
                    message: this.i18nService.t("common.SELECTION.SELECTION_UNFOUND")
                }
            }
        } catch (error: any) {
            await conn.rollback();
            return {
                id: -1,
                state: false,
                message: `${this.i18nService.t("common.ERROR")}: ${error.sqlMessage}`
            }
        } finally {
            await conn.release();
        }
    }

    public async deleteSelectionById(selectionId: number): Promise<ReturnMessage> {
        let returnMessage !: ReturnMessage;
        const conn = await this.pool.getConnection();
        try {
            await conn.beginTransaction();
            await conn.query('DELETE FROM Selection_Page WHERE selectionId = ?', [selectionId]);
            await conn.query('DELETE FROM Selection_Media WHERE selectionId = ?', [selectionId]);
            await conn.query('DELETE FROM License_Selection WHERE selectionId = ?', [selectionId]);
            await conn.query('DELETE FROM Selection WHERE id = ?', [selectionId]);
            await conn.commit();
            returnMessage = {
                id: -1,
                state: true,
                message: this.i18nService.t("common.SELECTION.SELECTION_DELETED")
            }
        } catch (error: any) {
            await conn.rollback();
            returnMessage = {
                id: -1,
                state: false,
                message: `${this.i18nService.t("common.ERROR")}: ${error.sqlMessage}`
            }
        } finally {
            await conn.release();
        }
        return returnMessage;
    }

    private async insertManyMediasIntoSelection(medias: number[], selectionId: number, conn: mariadb.PoolConnection): Promise<string> {
        try {
            const values: any[] = [];
            if (medias.length > 0) {
                medias.forEach((media: number, index) => {
                    values.push(selectionId, media, index);
                });
                const query: string = `
                    INSERT INTO Selection_Media (selectionId, mediaId, orderIndex)
                    VALUES ${medias.map(() => '(?, ?, ?)').join(', ')}`;
                await conn.query(query, values);
                return this.i18nService.t("common.SELECTION.COUNT_MEDIA_ADDED_INTO_SELECTION", {
                    args: {
                        count: medias.length
                    }
                })
            } else {
                return this.i18nService.t("common.SELECTION.NO_MEDIA_ADDED_INTO_SELECTION");
            }
        } catch (error) {
            throw error;
        }
    }

    public async updateSelectionByPageType(selectionIds: number[], pageType: PageType, isOrderRandom: boolean): Promise<ReturnMessage> {
        const conn = await this.pool.getConnection();
        try {
            await conn.beginTransaction();
            const values: any[] = [];
            await conn.query(`DELETE FROM Selection_Page WHERE pageType = ?`, [pageType]);
            if (selectionIds.length > 0) {
                selectionIds.forEach((selectionId: number, index) => {
                    values.push(selectionId, pageType, index, isOrderRandom ? 1 : 0);
                });
                const query: string = `INSERT INTO Selection_Page
                    (selectionId, pageType, orderIndex, isOrderRandom)
                    VALUES ${selectionIds.map(() => '(?, ?, ?, ?)').join(', ')}`;
                const result = await conn.query(query, values);
                await conn.commit();
                return {
                    id: 1,
                    state: true,
                    message: `${this.i18nService.t("common.SELECTION.SELECTION_ADDED_INTO_PAGE")} ${pageType} (${result.affectedRows})`
                }
            } else {
                await conn.commit();
                return {
                    id: 1,
                    state: true,
                    message: `${this.i18nService.t("common.SELECTION.NOT_SELECTION_ADDED_INTO_PAGE")} ${pageType}`
                }
            }
        } catch (error: any) {
            await conn.rollback();
            return {
                id: -1,
                state: false,
                message: `${this.i18nService.t("common.ERROR")}: ${error.sqlMessage}`
            }
        } finally {
            await conn.release();
        }
    }

}
