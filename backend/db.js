const mongoose = require('mongoose');

function connectDB(uri) {
  return mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
}

module.exports = connectDB;
