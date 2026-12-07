<?php
declare(strict_types=1);

namespace App;

use RuntimeException;

final class HttpException extends RuntimeException
{
    public function __construct(
        string $message,
        public int $status,
        public string $errorCode = 'request_error',
        public mixed $details = null,
    ) {
        parent::__construct($message);
    }
}
