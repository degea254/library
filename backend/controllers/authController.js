import { generate } from "otp-generator";
import User from "../models/User.js";
import sendOTP from "../utils/sendOTP.js";
import bcrypt from "bcrypt";
import { v4 as uuidv4 } from "uuid";
import jwt from "jsonwebtoken";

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
    const { email, department, stream, semester, year, rollNumber } = req.body;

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
      rollNumber,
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

//login as a student
export async function loginuser(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
        success: false,
      });
    }

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "user not found",
      });
    }

    if (!user.isVerified) {
      return res.status(400).json({
        success: false,
        message: " please verify your email with otp before loggin in ",
      });
    }

    if (!(await bcrypt.compare(password, user.password))) {
      return res.status(400).json({
        success: false,
        message: " Invalid credentials",
      });
    }

    const token = jwt.sign(
      {
        id: user._id,
        role: user.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" },
    );

    const { password: _, ...userResponse } = user.toObject();

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: userResponse,
    });
  } catch (error) {
    console.error("Error logging in user", error);
    return res.status(500).json({
      success: false,
      message: "Error logging in",
    });
  }
}

//get current  user details

export async function getProfile(req, res) {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return res.status(404).json({
        message: "User notfound",
      });
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error("Error fetching profile ", error);

    res.status(500).json({
      message: " Error fetching profile",
      error: error.message,
    });
  }
}

//update user profile
export async function updateProfile(req, res) {
  try {
    const {
      name,
      email,
      phone,
      department,
      stream,
      semester,
      academicYear,
      rollNumber,
    } = req.body;

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: " user not found",
      });
    }

    if (email) {
      const normalizedEmail = email.toLowerCase();

      if (normalizedEmail !== user.email.toLowerCase()) {
        if (user.role == "user") {
          return res.status(400).json({
            message: "Students are not allowed to chenge their email address",
          });
        }

        if (
          await User.findOne({ email: normalizedEmail, _id: { $ne: user._id } })
        ) {
          return res.status(400).json({
            message: "Email already in use by another user ",
          });
        }

        user.email = normalizedEmail;
      }
    }

    if (phone) {
      const cleanPhone = phone.toString().replace(/\D/g, "");

      if (cleanPhone.length !== 10) {
        return res.status(400).json({
          message: "mobile number must be exactly 10 digits long",
        });
      }
      user.phone = cleanPhone;
    }

    if (name) user.name = name;
    if (department) user.department = department;
    if (stream) user.stream = stream;
    if (semester) user.semester = semester;
    if (academicYear) user.academicYear = academicYear;
    if (rollNumber) user.rollNo = rollNumber;

    await user.save();

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user,
    });
  } catch (error) {
    console.error("Error updating profile ", error);
    res.status(500).json({
      success: false,
      message: "Error updating profile",
      error: error.message,
    });
  }
}
