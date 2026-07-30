const Bill = require("../models/Bill");
const Product = require("../models/Product");

exports.createBill = async (req,res)=>{
 try{

  const {customerName, items} = req.body;

  let billProducts = [];
  let totalAmount = 0;

  for(let item of items){

    const product = await Product.findById(item.productId);

    if(!product){
      return res.status(404).json({message:"Product not found"});
    }

    // check stock
    if(product.quantity < item.quantity){
      return res.status(400).json({
        message:`Insufficient stock for ${product.name}`
      });
    }

    // reduce inventory
    product.quantity -= item.quantity;
    await product.save();

    const total = item.quantity * product.price;
    totalAmount += total;

    billProducts.push({
      productId: product._id,
      name: product.name,
      quantity: item.quantity,
      price: product.price,
      total: total
    });
  }

  const bill = new Bill({
    customerName,
    products: billProducts,
    totalAmount
  });

  await bill.save();

  res.json({
    message:"Bill created successfully",
    bill
  });

 }catch(err){
  res.status(500).json({error:err.message});
 }
};


// Get All Bills
exports.getBills = async (req,res)=>{
 try{
  const bills = await Bill.find();
  res.json(bills);
 }catch(err){
  res.status(500).json({error:err.message});
 }
};