import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { env } from './config/env.js';
import { notFound, errorHandler } from './middlewares/errorHandler.js';
import authRoutes from './modules/auth/auth.routes.js';
import schoolRoutes from './modules/school/school.routes.js';
import studentRoutes from './modules/student/student.routes.js';
import companyRoutes from './modules/company/company.routes.js';
import lecturerRoutes from './modules/lecturer/lecturer.routes.js';
import notificationRoutes from './modules/common/notification.routes.js';

const app = express();
app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json());
app.use(morgan('dev', { skip: (req) => req.path.startsWith('/api/student/cv/download/') }));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/school', schoolRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/company', companyRoutes);
app.use('/api/lecturer', lecturerRoutes);
app.use('/api/notifications', notificationRoutes);

app.use(notFound);
app.use(errorHandler);
export default app;
