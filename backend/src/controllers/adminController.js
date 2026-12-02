import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as adminService from '../services/adminService.js';

export const listUsers = asyncHandler(async (req, res) => {
  const { items, meta } = await adminService.listUsers(req.validated.query);
  sendSuccess(res, items, 200, meta);
});

export const getUser = asyncHandler(async (req, res) => {
  sendSuccess(res, await adminService.getUser(req.validated.params.id));
});

export const changeStatus = asyncHandler(async (req, res) => {
  sendSuccess(
    res,
    await adminService.changeStatus(req.user, req.validated.params.id, req.body, req.ip),
  );
});

export const grantRole = asyncHandler(async (req, res) => {
  sendSuccess(res, await adminService.grantRole(req.user, req.validated.params.id, req.body, req.ip));
});

export const revokeRole = asyncHandler(async (req, res) => {
  sendSuccess(res, await adminService.revokeRole(req.user, req.validated.params.id, req.body, req.ip));
});

export const listAudit = asyncHandler(async (req, res) => {
  const { items, meta } = await adminService.listAudit(req.validated.query);
  sendSuccess(res, items, 200, meta);
});

export const listConfig = asyncHandler(async (req, res) => {
  sendSuccess(res, await adminService.listConfig());
});

export const updateConfig = asyncHandler(async (req, res) => {
  sendSuccess(
    res,
    await adminService.updateConfig(req.user, req.validated.params.key, req.body, req.ip),
  );
});

export const metrics = asyncHandler(async (req, res) => {
  sendSuccess(res, await adminService.metrics());
});
