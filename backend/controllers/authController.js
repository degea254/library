import { generate } from "otp-generator";
import User from "../models/User.js";

//registration and sending otp to email
export const registerUser = async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;

    if (!email) {
      return res.status(400).json({ message: " Email is required " });
    }

    const cleanPhone = phone ? phone.toString().replace(/\D/g, "") : "";

    if (cleanPhone.length !== 10) {
      return res.status(400).json({ message: "Invalid phone number" });
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      if (existingUser.isVerified) {
        return res.status(400).json({ message: "user already exists" });
      }

      await User.deleteOne({ email });
    }

    const otp = generate(6, {
      upperCaseAlphabets: false,
      lowerCaseAlphabets: false,
      specialChars: false,
    });

    //to send otp to email

    try {
    } catch (error) {}
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};
