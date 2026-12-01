import { createTransport } from "nodemailer";

const sendOTP = async (email, otp) => {
  const transporter = createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to: email,
    subject: "your OTP for registration",
    html: `<p> Your OTP for registration is <b>${otp}<b></p>`,
  });
};

export default sendOTP;
