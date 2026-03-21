import { Request, Response, NextFunction } from 'express';
import { streamingService } from '../services/streaming.service';
import { sendCreated, sendMessage, sendPaginated, sendSuccess } from '../utils/response';
import { parsePagination } from '../utils/pagination';

export class StreamController {
    async create(req: Request, res: Response, next: NextFunction) {
        try {
            const session = await streamingService.create(req.tenantId!, req.user!.$id, req.body);
            sendCreated(res, session);
        } catch (error) {
            next(error);
        }
    }

    async list(req: Request, res: Response, next: NextFunction) {
        try {
            const { page, limit } = parsePagination(req);
            const result = await streamingService.list(req.tenantId!, {
                page,
                limit,
                status: req.query.status as any,
                courseId: req.query.courseId as string | undefined,
            });
            sendPaginated(res, result.sessions, result.total, page, limit);
        } catch (error) {
            next(error);
        }
    }

    async getById(req: Request, res: Response, next: NextFunction) {
        try {
            const session = await streamingService.getById(req.params.id, req.tenantId!);
            sendSuccess(res, session);
        } catch (error) {
            next(error);
        }
    }

    async update(req: Request, res: Response, next: NextFunction) {
        try {
            const session = await streamingService.update(
                req.params.id,
                req.tenantId!,
                req.user!.$id,
                req.body,
            );
            sendSuccess(res, session);
        } catch (error) {
            next(error);
        }
    }

    async delete(req: Request, res: Response, next: NextFunction) {
        try {
            await streamingService.delete(req.params.id, req.tenantId!, req.user!.$id);
            sendMessage(res, 'Stream session deleted successfully');
        } catch (error) {
            next(error);
        }
    }

    async start(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await streamingService.startStream(req.params.id, req.tenantId!, req.user!.$id);
            sendSuccess(res, result);
        } catch (error) {
            next(error);
        }
    }

    async end(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await streamingService.endStream(req.params.id, req.tenantId!, req.user!.$id);
            sendSuccess(res, result);
        } catch (error) {
            next(error);
        }
    }

    async join(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await streamingService.joinStream(
                req.params.id,
                req.tenantId!,
                req.user!.$id,
                req.body.displayName || req.user!.name || 'Viewer',
            );
            sendSuccess(res, result);
        } catch (error) {
            next(error);
        }
    }
}

export const streamController = new StreamController();
