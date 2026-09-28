// ImageStore talks to an S3-compatible object store for uploaded assets
// (card illustrations/sounds, user avatars).
package services

import (
	"context"
	"fmt"
	"io"
	"log"
	"mime"
	"os"
	"path/filepath"
	"strings"

	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/cors"
	"github.com/minio/minio-go/v7/pkg/credentials"
)

type ImageStore struct {
	client    *minio.Client
	bucket    string
	publicURL string
}

// NewImageStore builds a client from S3_* env vars. If S3_ENDPOINT or S3_BUCKET are unset, returns nil and logs a warning.
func NewImageStore() (*ImageStore, error) {
	endpoint := os.Getenv("S3_ENDPOINT")
	bucket := os.Getenv("S3_BUCKET")
	if endpoint == "" || bucket == "" {
		log.Println("storage: S3_ENDPOINT/S3_BUCKET not set, illustration upload disabled")
		return nil, nil
	}

	accessKey := os.Getenv("S3_ACCESS_KEY_ID")
	secretKey := os.Getenv("S3_SECRET_ACCESS_KEY")
	useSSL := os.Getenv("S3_USE_SSL") == "true"
	publicURL := strings.TrimSuffix(os.Getenv("S3_PUBLIC_URL"), "/")
	region := os.Getenv("S3_REGION") // R2 wants "auto"; MinIO/most S3 setups are fine unset

	client, err := minio.New(endpoint, &minio.Options{
		Creds:  credentials.NewStaticV4(accessKey, secretKey, ""),
		Secure: useSSL,
		Region: region,
	})
	if err != nil {
		return nil, fmt.Errorf("could not create S3 client: %w", err)
	}

	store := &ImageStore{client: client, bucket: bucket, publicURL: publicURL}
	store.ensureBucket(context.Background())
	return store, nil
}

// ensureBucket creates the bucket and makes it public-read if it doesn't
// exist yet. Mainly for MinIO, since R2's default is to allow public reads.
func (s *ImageStore) ensureBucket(ctx context.Context) {
	exists, err := s.client.BucketExists(ctx, s.bucket)
	if err != nil {
		log.Println("storage: could not reach bucket, illustration upload may fail:", err)
		return
	}
	if exists {
		return
	}
	if err := s.client.MakeBucket(ctx, s.bucket, minio.MakeBucketOptions{}); err != nil {
		log.Println("storage: could not create bucket:", err)
		return
	}
	policy := fmt.Sprintf(
		`{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"AWS":["*"]},"Action":["s3:GetObject"],"Resource":["arn:aws:s3:::%s/*"]}]}`,
		s.bucket,
	)
	if err := s.client.SetBucketPolicy(ctx, s.bucket, policy); err != nil {
		log.Println("storage: could not set public-read bucket policy:", err)
	}

	corsConfig := cors.NewConfig([]cors.Rule{{
		AllowedOrigin: []string{"*"},
		AllowedMethod: []string{"GET"},
	}})
	if err := s.client.SetBucketCors(ctx, s.bucket, corsConfig); err != nil {
		log.Println("storage: could not set bucket CORS:", err)
	}
}
func (s *ImageStore) UploadCardIllustration(
	ctx context.Context, cardID int64, filename, contentType string, size int64, reader io.Reader,
) (string, error) {
	return s.uploadCardAsset(ctx, "cards", cardID, filename, contentType, size, reader)
}

func (s *ImageStore) UploadCardSound(
	ctx context.Context, cardID int64, filename, contentType string, size int64, reader io.Reader,
) (string, error) {
	return s.uploadCardAsset(ctx, "card-sounds", cardID, filename, contentType, size, reader)
}

func (s *ImageStore) UploadUserAvatar(
	ctx context.Context, userID int64, filename, contentType string, size int64, reader io.Reader,
) (string, error) {
	return s.uploadCardAsset(ctx, "avatars", userID, filename, contentType, size, reader)
}

func (s *ImageStore) uploadCardAsset(
	ctx context.Context, prefix string, cardID int64, filename, contentType string, size int64, reader io.Reader,
) (string, error) {
	ext := filepath.Ext(filename)
	if ext == "" {
		if exts, _ := mime.ExtensionsByType(contentType); len(exts) > 0 {
			ext = exts[0]
		}
	}
	key := fmt.Sprintf("%s/%d%s", prefix, cardID, ext)

	_, err := s.client.PutObject(ctx, s.bucket, key, reader, size, minio.PutObjectOptions{ContentType: contentType})
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%s/%s", s.publicURL, key), nil
}

func (s *ImageStore) DeleteUserAvatar(ctx context.Context, avatarURL string) error {
	i := strings.LastIndex(avatarURL, "/avatars/")
	if i < 0 {
		return nil
	}
	key := avatarURL[i+1:]
	if strings.Contains(key, "..") {
		return nil
	}
	return s.client.RemoveObject(ctx, s.bucket, key, minio.RemoveObjectOptions{})
}
