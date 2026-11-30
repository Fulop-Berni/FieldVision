import { getDataSource } from '../db/data-source';

class AppService {
  getHello(): string {
    return 'Hello World!';
  }
}

export const appService = new AppService();
