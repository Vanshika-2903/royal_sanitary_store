const mongoose = require("mongoose");

const productSchema = new mongoose.Schema({
  name: String,
  category: {
    type: String,
    enum: ["Tiles","Marble","Taps","Basin","Western Seat","Indian Seat"]
  },
  brand: String,
  price: Number,
  quantity: Number,
  size: String,
  description: String
},{timestamps:true});

module.exports = mongoose.model("Product", productSchema);