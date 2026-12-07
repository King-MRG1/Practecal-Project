<?php
declare(strict_types=1);

namespace App;

use RuntimeException;

final class ValidationException extends RuntimeException
{
    public function __construct(string $message, public array $details = [])
    {
        parent::__construct($message);
    }
}
