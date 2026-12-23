import mongoose from 'mongoose';

const wishlistItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  addedAt: { type: Date, default: Date.now },
  selectedColor: { type: String, trim: true },
  selectedSize: { type: String, trim: true },
}, { _id: false });

const wishlistSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  items: {
    type: [wishlistItemSchema],
    default: [],
    validate: {
      validator(items) {
        const ids = items.map((item) => String(item.product));
        return ids.length === new Set(ids).size;
      },
      message: 'A product can only appear once in a wishlist.',
    },
  },
}, { timestamps: true });

export const Wishlist = mongoose.models.Wishlist || mongoose.model('Wishlist', wishlistSchema);
export default Wishlist;
