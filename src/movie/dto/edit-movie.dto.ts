import { EditMediaDto } from 'src/media/dto/edit-media.dto';
import { EditMovie } from './edit-movie.interface';

export class EditMovieDto extends EditMediaDto implements EditMovie { }
