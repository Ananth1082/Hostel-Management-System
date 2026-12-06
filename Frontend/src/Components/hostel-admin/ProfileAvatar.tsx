import { Avatar, AvatarFallback, AvatarImage } from "@/Components/ui/avatar";

interface Props {
  username?: string;
  imgSrc?: string;
}
export function ProfileAvatar(props: Props) {
  return (
    <Avatar>
      {props.imgSrc && <AvatarImage src={props.imgSrc} alt={props.username ?? "Profile"} />}
      <AvatarFallback>
        {props.username
          ? props.username.split(" ").map((word) => word.charAt(0))
          : "CN"}
      </AvatarFallback>
    </Avatar>
  );
}
