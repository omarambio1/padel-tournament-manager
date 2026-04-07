import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import dashboardRouter from "./dashboard";
import tournamentsRouter from "./tournaments";
import categoriesRouter from "./categories";
import pairsRouter from "./pairs";
import groupsRouter from "./groups";
import matchesRouter from "./matches";
import standingsRouter from "./standings";
import bracketsRouter from "./brackets";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/dashboard", dashboardRouter);
router.use("/tournaments", tournamentsRouter);
router.use("/tournaments/:tournamentId/categories", categoriesRouter);
router.use("/tournaments/:tournamentId/categories/:categoryId/pairs", pairsRouter);
router.use("/tournaments/:tournamentId/categories/:categoryId/groups", groupsRouter);
router.use("/tournaments/:tournamentId/categories/:categoryId/matches", matchesRouter);
router.use("/tournaments/:tournamentId/categories/:categoryId/standings", standingsRouter);
router.use("/tournaments/:tournamentId/categories/:categoryId/brackets", bracketsRouter);

export default router;
