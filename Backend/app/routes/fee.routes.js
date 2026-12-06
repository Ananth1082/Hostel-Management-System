const { authJwt } = require("../middleware");
const controller = require("../controllers/fee.controller");

module.exports = function (app) {
  // Student: Fee Payments screen. Read-only, so it stays open like the rest
  // of the student reads in this app.
  app.get("/fees/user/:userId", controller.getFeesForUser);

  // Recording a payment is a bursary action, not a student one: this route
  // marks money as received without any money changing hands, so leaving it
  // open would let a student clear their own fees. Admin only.
  //
  // When a real payment provider is wired up, the student-facing path should
  // come back as a separate route driven by that provider's webhook, rather
  // than by widening this one.
  app.post(
    "/fees/pay",
    [authJwt.verifyToken, authJwt.isAdmin],
    controller.payNextInstalment
  );
};
