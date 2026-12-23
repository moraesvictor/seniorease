import { Body, Controller, Post } from "@nestjs/common";
import { AuthService } from "./auth.service";
import { ClientAddress } from "./client-address";
import { GoogleLoginDto } from "./dto/google-login.dto";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("register")
  register(@ClientAddress() address: string, @Body() dto: RegisterDto) {
    return this.authService.register(dto, address);
  }

  @Post("login")
  login(@ClientAddress() address: string, @Body() dto: LoginDto) {
    return this.authService.login(dto, address);
  }

  @Post("google")
  loginWithGoogle(@ClientAddress() address: string, @Body() dto: GoogleLoginDto) {
    return this.authService.loginWithGoogle(dto.code, address);
  }
}
