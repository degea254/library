import mongoose from "mongoose";

export const connectDB = async () => {
  mongoose
    .connect(
      "mongodb+srv://josekathata_db_user:CNvTtjRzX6Rcf0Hl@cluster0.81re8w0.mongodb.net/LibraryManagement",
    )
    .then(() => {
      console.log(`
        
            MongoDB connected`);
    });
};
