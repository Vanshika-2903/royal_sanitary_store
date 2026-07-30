const Product = require("../models/Product");

// Add Product
exports.addProduct = async (req,res)=>{
 try{
  const product = new Product(req.body);
  await product.save();
  res.json({message:"Product Added",product});
 }catch(err){
  res.status(500).json({error:err.message});
 }
};

// Get All Products
exports.getProducts = async (req,res)=>{
 try{
  const products = await Product.find();
  res.json(products);
 }catch(err){
  res.status(500).json({error:err.message});
 }
};

// Get Single Product
exports.getProduct = async (req,res)=>{
 try{
  const product = await Product.findById(req.params.id);
  res.json(product);
 }catch(err){
  res.status(500).json({error:err.message});
 }
};

// Update Product
exports.updateProduct = async (req,res)=>{
 try{
  const product = await Product.findByIdAndUpdate(
    req.params.id,
    req.body,
    {new:true}
  );
  res.json(product);
 }catch(err){
  res.status(500).json({error:err.message});
 }
};

// Delete Product
exports.deleteProduct = async (req,res)=>{
 try{
  await Product.findByIdAndDelete(req.params.id);
  res.json({message:"Product deleted"});
 }catch(err){
  res.status(500).json({error:err.message});
 }
};