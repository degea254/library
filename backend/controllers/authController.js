import { generate } from "otp-generator";
import User from "../models/User.js";
import sendOTP from "../utils/sendOTP.js";
import bcrypt from "bcrypt";
import { v4 as uuidv4 } from "uuid";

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
      await sendOTP(email, otp);
    } catch (emailError) {
      console.error("Error sending OTP email:", emailError);
      return res.status(500).json({ message: "Failed to send OTP email" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // otp expires after 10 minutes

    const studentId = `ST-${uuidv4().slice(0, 8).toUpperCase()}`;

    const user = await User.create({
      name,
      email,
      phone: cleanPhone,
      password: hashedPassword,
      otp,
      otpExpiry,
      studentId,
    });

    res.status(201).json({
      message:
        "User registered successfully . Please check your email for the OTP to verify your account ",
      user,
    });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Server registering user", error: error.message });
  }
};

//step 2 verify the otp
export async function verifyOTP(req, res) {
  try {
    const { email, otp } = req.body;

    if (!email) return res.status(400).json({ message: "email is required" });

    const user = await User.findOne({ email });

    if (!user) {
      res.status(404).json({
        message: "User not found",
      });
    }

    if (user.otp !== otp || new Date() > new Date(user.otpExpiry)) {
      return res.status(400).json({
        message: "Invalid or expired OTP",
      });
    }

    Object.assign(user, { isVerified: true, otp: null, otpExpiry: null });
    await user.save();
    res.status(200).json({
      message: "OTP verified successfully and user is now verified",
    });
  } catch (error) {
    console.error("Error verified OTP ", error);

    res.status(500).json({
      message: "Error verifying OTP",
      error: error.message,
    });
  }
}

//step 3 complete profile after otp verification
export async function completeProfile(req, res) {
  try {
    const { email, department, stream, semester, year, rollNo } = req.body;

    if (!email)
      return res.status(400).json({
        message: "email is required",
      });

    const user = await User.findOne({ email });

    if (!user)
      return res.status(404).json({
        message: "user not found",
      });

    if (!user.isVerified)
      return res.status(400).json({
        message: "user is not verified",
      });

    Object.assign(user, {
      department,
      stream,
      semester,
      year,
      rollNo,
      isProfileComplete: true,
    });

    await user.save();

    res.status(200).json({
      message: "Profile completed successfully",
    });
  } catch (error) {
    console.error("Error completing profile ", error);
    res.status(500).json({
      message: "Error completing profile",
      error: error.message,
    });
  }
}
