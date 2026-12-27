import { z } from 'zod';

export const supportCategories = [
  'Account & Login',
  'Store & Payments',
  'Website / Technical Issue',
  'Server Gameplay',
  'Purchase Delivery',
  'Other',
];

export const supportStatuses = ['Open', 'In Progress', 'Waiting on Player', 'Resolved', 'Closed'];
export const supportPriorities = ['Low', 'Normal', 'High', 'Urgent'];

export const createTicketSchema = z.object({
  subject: z.string().trim().min(5, 'Give your ticket a clear subject (at least 5 characters).').max(100),
  category: z.enum(supportCategories),
  message: z.string().trim().min(20, 'Please include at least 20 characters so support can understand the issue.').max(4000),
});

export const ticketReplySchema = z.object({
  message: z.string().trim().min(1, 'Write a message before sending.').max(4000),
});

export const staffTicketUpdateSchema = z.object({
  status: z.enum(supportStatuses),
  priority: z.enum(supportPriorities).optional(),
});

export const ticketIdSchema = z.string().uuid('Invalid ticket reference.');
