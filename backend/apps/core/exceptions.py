class ClientError(Exception):
    """API error with public {detail, code} shape."""

    def __init__(
        self,
        code: str,
        detail: str,
        status_code: int = 400,
        headers: dict[str, str] | None = None,
    ):
        self.code = code
        self.detail = detail
        self.status_code = status_code
        self.headers = dict(headers) if headers else {}
        super().__init__(code, detail, status_code)

    def __reduce__(self):
        return (self.__class__, (self.code, self.detail, self.status_code, self.headers))
