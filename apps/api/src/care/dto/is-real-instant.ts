import { ValidateBy, type ValidationOptions } from "class-validator";

export const IsRealInstant = (options?: ValidationOptions) =>
  ValidateBy(
    {
      name: "isRealInstant",
      validator: {
        validate: (value) => {
          if (typeof value !== "string") return false;
          const year = new Date(value).getUTCFullYear();
          return year >= 2000 && year < 3000;
        },
      },
    },
    options,
  );
