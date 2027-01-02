export default function AuthAlert({ message }: { message: string }) {
  return (
    <p role="alert" className="alert-error auth-alert">
      {message}
    </p>
  );
}
