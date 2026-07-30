const mongoose = require("mongoose");

const billSchema = new mongoose.Schema({
  customerName: String,

  products:[
    {
      productId:{
        type: mongoose.Schema.Types.ObjectId,
        ref:"Product"
      },
      name:String,
      quantity:Number,
      price:Number,
      total:Number
    }
  ],

  totalAmount:Number,
  date:{
    type:Date,
    default:Date.now
  }

});

module.exports = mongoose.model("Bill", billSchema);