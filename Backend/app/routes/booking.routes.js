const controller = require("../controllers/booking.controller");

module.exports = function (app) {
  // Student: Bed Booking screen
  app.get("/room/beds/:roomId", controller.getBedsForRoom);
  app.post("/room/book", controller.createBooking);
  app.get("/booking/user/:userId", controller.getBookingsForUser);
  app.post("/booking/cancel", controller.cancelBooking);

  // Hostel office: Admin Management screen
  app.get("/admin/booking/requests", controller.getAllBookings);
  app.post("/admin/booking/approve", controller.approveBooking);
  app.post("/admin/booking/reject", controller.rejectBooking);
  app.post("/admin/booking/release", controller.releaseBed);
};
