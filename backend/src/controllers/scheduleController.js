import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as scheduleService from '../services/scheduleService.js';

export const create = asyncHandler(async (req, res) => {
  sendSuccess(res, await scheduleService.createSchedule(req.user.id, req.body), 201);
});

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, await scheduleService.listSchedules(req.user.id));
});

export const getOne = asyncHandler(async (req, res) => {
  sendSuccess(res, await scheduleService.getSchedule(req.user.id, req.validated.params.id));
});

export const update = asyncHandler(async (req, res) => {
  sendSuccess(res, await scheduleService.updateSchedule(req.user.id, req.validated.params.id, req.body));
});

export const pause = asyncHandler(async (req, res) => {
  sendSuccess(res, await scheduleService.setPaused(req.user.id, req.validated.params.id, false));
});

export const resume = asyncHandler(async (req, res) => {
  sendSuccess(res, await scheduleService.setPaused(req.user.id, req.validated.params.id, true));
});

export const remove = asyncHandler(async (req, res) => {
  sendSuccess(res, await scheduleService.deleteSchedule(req.user.id, req.validated.params.id));
});
